import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'crm-secret-key';

export interface AuthRequest extends Request {
  user?: {
    id: number;
    username: string;
    name: string;
    role: string;
  };
}

export const authMiddleware = (req: AuthRequest, res: Response, next: () => void) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      code: 1,
      message: '未授权访问，请先登录'
    });
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      code: 1,
      message: '令牌无效或已过期，请重新登录'
    });
  }
};

export { JWT_SECRET };
