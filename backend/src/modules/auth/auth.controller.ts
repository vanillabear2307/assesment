import type { Request, Response } from 'express';
import type { LoginInput, RegisterInput } from './auth.schema.js';
import { loginUser, registerUser } from './auth.service.js';

export async function registerHandler(req: Request, res: Response): Promise<void> {
  const result = await registerUser(req.body as RegisterInput);
  res.status(201).json(result);
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const result = await loginUser(req.body as LoginInput);
  res.status(200).json(result);
}
