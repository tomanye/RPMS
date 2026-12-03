import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { RealtimeJobEvent } from '../src/types/admin.ts';

class RealtimeHub extends EventEmitter {
  private clients = new Set<Response>();
  private recentEvents: RealtimeJobEvent[] = [];

  registerClient(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const connectionId = crypto.randomUUID();
    res.write(`event: connected\ndata: ${JSON.stringify({ connectionId, hub: '/hubs/bsc-realtime' })}\n\n`);
    this.clients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(`: keepalive ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        this.clients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      this.clients.delete(res);
    });
  }

  getRecentEvents(): RealtimeJobEvent[] {
    return this.recentEvents;
  }

  broadcast(event: RealtimeJobEvent) {
    const existingIdx = this.recentEvents.findIndex((e) => e.jobId === event.jobId);
    if (existingIdx >= 0) {
      this.recentEvents[existingIdx] = event;
    } else {
      this.recentEvents.unshift(event);
      if (this.recentEvents.length > 30) {
        this.recentEvents.length = 30;
      }
    }
    const payload = `event: jobUpdate\ndata: ${JSON.stringify(event)}\n\n`;
    for (const client of this.clients) {
      try {
        client.write(payload);
      } catch {
        this.clients.delete(client);
      }
    }
  }

  runBackgroundJob(params: {
    jobType: RealtimeJobEvent['jobType'];
    titleEn: string;
    titleAm: string;
    onComplete?: () => void;
    completeMessageEn: string;
    completeMessageAm: string;
  }): string {
    const jobId = `HF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const emit = (progress: number, status: RealtimeJobEvent['status'], msgEn: string, msgAm: string) => {
      this.broadcast({
        jobId,
        jobType: params.jobType,
        titleEn: params.titleEn,
        titleAm: params.titleAm,
        progress,
        status,
        messageEn: msgEn,
        messageAm: msgAm,
        timestampGc: new Date().toISOString(),
      });
    };

    emit(10, 'Queued', 'Queued in Hangfire worker pool', 'በHangfire የስራ ወረፋ ውስጥ ተመዝግቧል');

    setTimeout(() => {
      emit(45, 'Running', 'Processing enterprise batch records...', 'የጅምላ መረጃዎች በመከናወን ላይ ናቸው...');
    }, 450);

    setTimeout(() => {
      emit(80, 'Running', 'Validating organizational scope and audit trail...', 'ድርጅታዊ ወሰን እና የኦዲት መዝገብ በመረጋገጥ ላይ...');
    }, 950);

    setTimeout(() => {
      if (params.onComplete) params.onComplete();
      emit(100, 'Completed', params.completeMessageEn, params.completeMessageAm);
    }, 1450);

    return jobId;
  }
}

export const realtimeHub = new RealtimeHub();
