import { Router } from 'express';
import { authRouter } from './auth.routes';
import { userRouter } from './user.routes';
import { projectRouter } from './project.routes';

/**
 * Aggregates every feature router under the API prefix (mounted in app.ts).
 * Tasks are nested inside the project router (/projects/:projectId/tasks).
 */
const router = Router();

router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/projects', projectRouter);

export const apiRouter = router;
