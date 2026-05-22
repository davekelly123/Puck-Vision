import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { playerRouter } from './routes/player';
import { clubsRouter } from './routes/clubs';
import { coursesRouter } from './routes/courses';
import { roundsRouter } from './routes/rounds';
import { coachRouter } from './routes/coach';

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api/player', playerRouter);
app.use('/api/clubs', clubsRouter);
app.use('/api/courses', coursesRouter);
app.use('/api/rounds', roundsRouter);
app.use('/api/coach', coachRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

app.listen(port, () => {
  console.log(`Golf Coach API listening on http://localhost:${port}`);
});
