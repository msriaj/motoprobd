import { failOrCancel } from "../handle";
export const POST = (req: Request) => failOrCancel(req, "cancelled");
