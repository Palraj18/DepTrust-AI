import { apiRequest } from './client';

export const terminalJobStates = new Set(['completed', 'completed_partial', 'failed', 'cancelled', 'expired']);
export const jobLabel = (value) => ({ completed_partial: 'Completed with partial results', cancellation_requested: 'Cancellation requested', retrying: 'Retry scheduled' }[value] || value?.replaceAll('_', ' ') || 'Unknown');

export async function watchJob(id, signal, onState, onConnection) {
  let last = '';
  while (!signal.aborted) {
    try {
      const { data: stream } = await apiRequest(`/api/v1/jobs/${id}/events`, { responseType: 'stream', headers: last ? { 'Last-Event-ID': last } : {}, signal, timeoutMs: 15000 });
      const reader = stream.getReader(); const decoder = new TextDecoder(); let buffer = '';
      try {
        while (!signal.aborted) {
          let timer;
          const chunk = await Promise.race([reader.read(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Progress heartbeat timeout')), 20000); })]).finally(() => clearTimeout(timer));
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true }).replaceAll('\r\n', '\n');
          if (buffer.length > 65536) throw new Error('Progress event exceeded its limit');
          let end;
          while ((end = buffer.indexOf('\n\n')) >= 0) {
            const event = buffer.slice(0, end); buffer = buffer.slice(end + 2);
            if (event.includes('event: unavailable')) throw new Error('Progress temporarily unavailable');
            const line = event.split('\n').find((item) => item.startsWith('data: '));
            if (!line) continue;
            const state = JSON.parse(line.slice(6)); last = String(state.version); onState(state); onConnection('live');
            if (terminalJobStates.has(state.state)) return;
          }
        }
      } finally { await reader.cancel().catch(() => {}); }
    } catch {
      if (signal.aborted) return;
      onConnection('polling');
    }
    await new Promise((resolve) => { const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); }; const timer = setTimeout(done, 3000); signal.addEventListener('abort', done, { once: true }); if (signal.aborted) done(); });
  }
}
