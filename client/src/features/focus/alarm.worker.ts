/** Browsers slow down timers of hidden tabs to once a minute; a worker's timer stays exact. */
let timer: ReturnType<typeof setTimeout> | undefined;

self.onmessage = (event: MessageEvent<number | null>) => {
  clearTimeout(timer);
  if (event.data !== null) timer = setTimeout(() => self.postMessage('due'), event.data);
};
