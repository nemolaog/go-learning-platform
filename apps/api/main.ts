import "reflect-metadata";
import {
  Body,
  Controller,
  Get,
  Headers,
  Module,
  Post,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Server } from "socket.io";
import { z } from "zod";
import { compile, points, verifyAttempt } from "@sensei/shared";
import { parse, replay, type Tree } from "@sensei/sgf";
import { init, play, setup, type Game } from "@sensei/go-engine";
const db = new PrismaClient(),
  token = () => randomBytes(24).toString("hex");
type Identity = { id: string; role: string; expires: number };
const sessions = new Map<string, Identity>();
function auth(key: string) {
  const u = sessions.get(key);
  if (!u || u.expires < Date.now()) throw new UnauthorizedException();
  return u;
}
let requests = 0;
setInterval(() => {
  requests = 0;
  for (const [k, u] of sessions) if (u.expires < Date.now()) sessions.delete(k);
}, 60000);
@Controller("api")
class Api {
  @Get("health") health() {
    return { ok: true };
  }
  @Post("login") async login(@Body() body: unknown) {
    const data = z
      .object({ alias: z.string(), password: z.string().max(128) })
      .safeParse(body);
    if (!data.success || ++requests > 30) throw new UnauthorizedException();
    const user = await db.user.findUnique({
      where: { alias: data.data.alias },
    });
    const [salt, digest] = user?.hash.split(":") ?? ["demo", "00".repeat(64)];
    if (
      !timingSafeEqual(
        scryptSync(data.data.password, salt, 64),
        Buffer.from(digest, "hex"),
      ) ||
      !user
    )
      throw new UnauthorizedException();
    const key = token();
    sessions.set(key, {
      id: user.id,
      role: user.role,
      expires: Date.now() + 28800000,
    });
    return { key, role: user.role };
  }
  @Get("classes") classes(@Headers("authorization") key: string) {
    const u = auth(key),
      teacher = u.role === "Teacher";
    return db.class.findMany({
      where: teacher
        ? { owner: u.id }
        : { members: { some: { studentId: u.id } } },
      include: {
        lessons: {
          include: {
            attempts: {
              where: teacher ? {} : { studentId: u.id },
              select: {
                solved: true,
                created: true,
                student: { select: { alias: true } },
              },
            },
          },
        },
      },
    });
  }
  @Post("lesson") async lesson(
    @Headers("authorization") key: string,
    @Body() body: unknown,
  ) {
    const u = auth(key);
    const r = z
      .object({
        classId: z.string(),
        text: z.string().min(1),
        due: z.coerce.date(),
        puzzle: z.unknown(),
      })
      .safeParse(body);
    if (!r.success) throw new BadRequestException();
    if (
      u.role !== "Teacher" ||
      !(await db.class.count({ where: { id: r.data.classId, owner: u.id } }))
    )
      throw new ForbiddenException();
    let puzzle;
    try {
      puzzle = compile(r.data.puzzle).puzzle;
    } catch (e) {
      throw new BadRequestException(String(e));
    }
    return db.lesson.create({ data: { ...r.data, puzzle } });
  }
  @Post("attempt") async attempt(
    @Headers("authorization") key: string,
    @Body() body: unknown,
  ) {
    const u = auth(key),
      r = z
        .object({
          id: z.string(),
          line: points.min(1),
          requestId: z.string().uuid().optional(),
        })
        .safeParse(body);
    if (!r.success) throw new BadRequestException();
    const l = await db.lesson.findFirst({
      where: {
        id: r.data.id,
        course: { members: { some: { studentId: u.id } } },
      },
    });
    if (!l) throw new ForbiddenException();
    let solved;
    try {
      solved = verifyAttempt(compile(l.puzzle), r.data.line);
    } catch (e) {
      throw new BadRequestException(String(e));
    }
    const data = { studentId: u.id, lessonId: l.id, line: r.data.line, solved };
    if (!r.data.requestId) return db.attempt.create({ data });
    // The existing primary key makes retries safe even after a lost response.
    const id = [u.id, l.id, r.data.requestId].join(":");
    await db.attempt.createMany({
      data: [{ id, ...data }],
      skipDuplicates: true,
    });
    const attempt = await db.attempt.findUniqueOrThrow({ where: { id } });
    if (JSON.stringify(attempt.line) !== JSON.stringify(data.line))
      throw new BadRequestException(
        "This request already recorded a different line.",
      );
    return attempt;
  }
  @Get("records") records(@Headers("authorization") key: string) {
    return db.record.findMany({ where: { owner: auth(key).id } });
  }
  @Post("records") save(
    @Headers("authorization") key: string,
    @Body("sgf") sgf: string,
  ) {
    const owner = auth(key).id;
    try {
      parse(sgf);
    } catch {
      throw new BadRequestException();
    }
    return db.record.create({ data: { owner, sgf } });
  }
}
@Module({ controllers: [Api] })
class App {}
async function start() {
  if (process.env.SEED === "true") {
    const users = [];
    for (const role of ["Teacher", "Student", "Admin"]) {
      const salt = token(),
        alias = role.toLowerCase();
      users.push(
        await db.user.upsert({
          where: { alias },
          update: {},
          create: {
            alias,
            role,
            hash:
              salt +
              ":" +
              scryptSync("GoDemo-" + alias, salt, 64).toString("hex"),
          },
        }),
      );
    }
    await db.class.upsert({
      where: { id: "bamboo" },
      update: {},
      create: {
        name: "Bamboo club",
        id: "bamboo",
        owner: users[0].id,
        members: { create: { studentId: users[1].id } },
      },
    });
  }
  const app = await NestFactory.create(App);
  SwaggerModule.setup(
    "docs",
    app,
    SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle("GoSensei").build(),
    ),
  );
  const io = new Server(app.getHttpServer(), { maxHttpBufferSize: 4096 });
  type Room = {
    tree?: Tree;
    path?: number[];
    owner: string;
    guest: string;
    allow: boolean;
    privatePlay: boolean;
    g: Game;
    v: number;
    marks: Record<number, string>;
  };
  const rooms = new Map<string, Room>();
  io.use((s, next) => {
    try {
      auth(s.handshake.auth.key);
      next();
    } catch {
      next(Error("Sign in"));
    }
  });
  io.on("connection", (s) => {
    let last = 0;
    s.on("action", (body) => {
      try {
        const u = auth(s.handshake.auth.key);
        if (Date.now() - last < 80) throw Error();
        last = Date.now();
        const { op, code, v, i, n, sgf } = z
          .object({
            sgf: z.string().max(3500).optional(),
            op: z.string(),
            code: z.string().default(""),
            v: z.number().optional(),
            i: z.number().int().default(-1),
            n: z.number().default(9),
          })
          .parse(body);
        let id = code;
        if (op === "create" || op === "private") {
          if (op === "create" && u.role !== "Teacher") throw Error();
          id = token().slice(0, 12);
          rooms.set(id, {
            owner: u.id,
            guest: "",
            allow: false,
            privatePlay: op === "private",
            g: init(n),
            marks: {},
            v: 0,
          });
        }
        const r = rooms.get(id);
        if (!r) throw Error();
        const owner = r.owner === u.id;
        if (["join", "create", "private"].includes(op)) {
          if (s.data.room) s.leave(s.data.room);
          s.join(id);
          s.data.room = id;
          if (!owner && !r.guest) r.guest = u.id;
        } else {
          if (!s.rooms.has(id)) throw Error();
          if (v === r.v) {
            if (op === "move" || op === "pass") {
              if (
                r.privatePlay
                  ? (r.g.turn === 1 ? r.owner : r.guest) !== u.id
                  : !owner && !r.allow
              )
                throw Error();
              r.g = play(r.g, op === "pass" ? "pass" : i);
            } else if (!owner || r.privatePlay) throw Error();
            else if (op === "load" && sgf) {
              const tree = parse(sgf);
              r.g = replay(tree, []).g;
              r.tree = tree;
              r.path = [];
              r.marks = {};
            } else if (op === "branch" && r.tree && r.path) {
              const path = i < 0 ? r.path.slice(0, -1) : [...r.path, i];
              r.g = replay(r.tree, path).g;
              r.path = path;
              r.marks = {};
            } else if (op === "grant") r.allow = !r.allow;
            else if (op === "reset") {
              r.g = init(n);
              r.marks = {};
              delete r.tree;
              delete r.path;
            } else if (op === "triangle") {
              if (r.g.b[i] === undefined) throw Error();
              r.marks[i] = r.marks[i] ? "" : "△";
            } else if (["black", "white", "erase"].includes(op))
              r.g = setup(r.g, i, ["erase", "black", "white"].indexOf(op));
            else throw Error();
            r.v++;
          }
        }
        io.to(id).emit("state", {
          branches: r.tree && r.path ? replay(r.tree, r.path).t.k.length : 0,
          code: id,
          g: r.g,
          v: r.v,
          allow: r.allow,
          marks: r.marks,
        });
      } catch {
        s.emit("denied", "Check room code, permissions and move legality.");
      }
    });
  });
  await app.listen(3187, process.env.HOST ?? "127.0.0.1");
}
start();
