// FILE: src/rateLimiter.ts
import Bottleneck from 'bottleneck';
const rps = Number(process.env.RATE_LIMIT_RPS || 8);
export const limiter = new Bottleneck({
    minTime: Math.ceil(1000 / Math.max(1, rps)),
    reservoir: rps * 2,
    reservoirRefreshInterval: 1000,
    reservoirRefreshAmount: rps,
});
export default limiter;
