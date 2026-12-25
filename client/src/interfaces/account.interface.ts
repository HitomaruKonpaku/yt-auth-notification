export interface Account {
  id: string;
  handle: string;
  name: string;
  thumbnail_url: string | null;
}

export interface AccountsResponse {
  total: number;
  items: Account[];
}
