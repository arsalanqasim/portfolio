import type { VercelRequest, VercelResponse } from '@vercel/node';
import dotenv from 'dotenv';
import { handleAntonChat } from '../lib/antonChat';
dotenv.config({ quiet: true });
export default function handler(req: VercelRequest, res: VercelResponse) { return handleAntonChat(req,res); }
