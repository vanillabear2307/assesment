import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import { loginHandler, registerHandler } from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), registerHandler);
authRouter.post('/login', validate(loginSchema), loginHandler);
