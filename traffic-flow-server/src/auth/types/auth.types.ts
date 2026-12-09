export interface JwtPayload {
  sub: string;
  email: string;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  plan: string;
  avatar: string;
  mapStyle: string;
  pushNotifs: boolean;
  delayThresh: number;
  createdAt: Date;
}

export interface AuthResponse {
  accessToken: string;
  user: SafeUser;
}
