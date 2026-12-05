import type { Request, Response } from 'express';
import { appPromise } from '../server.ts';

export default async function handler(req: Request, res: Response): Promise<void> {
  const requestUrl = new URL(req.url || '/', 'http://localhost');
  const apiPath = requestUrl.searchParams.get('path')?.replace(/^\/+/, '');

  if (!apiPath) {
    res.status(404).json({ error: 'مسار API غير موجود.' });
    return;
  }

  requestUrl.searchParams.delete('path');
  req.url = `/api/${apiPath}${requestUrl.search}`;

  const app = await appPromise;
  app(req, res);
}
