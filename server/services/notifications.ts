import type { Application } from 'express';
import type Database from 'better-sqlite3';
import type { Server as SocketIOServer } from 'socket.io';

export function createNotification(
  db: Database.Database,
  notification: {
    userId: number;
    title: string;
    message: string;
    type: string;
    relatedId?: number | null;
  }
): void {
  db.prepare(
    `INSERT INTO notifications (user_id, title, message, type, related_id)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    notification.userId,
    notification.title,
    notification.message,
    notification.type,
    notification.relatedId ?? null
  );
}

export function emitUserNotification(app: Application, userId: number, title: string): void {
  const io = app.get('socketIO') as SocketIOServer | undefined;
  io?.to(`user:${userId}`).emit('notification:new', { title });
}
