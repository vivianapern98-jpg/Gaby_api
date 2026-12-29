export interface AuthUserPayload {
  id: string;
  role: string;
  nombre: string;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}
