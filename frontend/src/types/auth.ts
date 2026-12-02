export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "student" | "instructor" | "admin" | "auditor";
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}
