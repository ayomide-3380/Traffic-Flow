export interface CommentResponse {
  id: string;
  reportId: string;
  userId: string;
  author: string;
  avatar: string;
  text: string;
  createdAt: Date;
}
