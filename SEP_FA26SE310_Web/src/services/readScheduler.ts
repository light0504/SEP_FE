interface Subscriber {
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
  removeAbort: () => void
}
interface ReadJob {
  key: string
  run: (signal: AbortSignal) => Promise<unknown>
  controller: AbortController
  subscribers: Set<Subscriber>
  cancelTimer?: ReturnType<typeof setTimeout>
}

const aborted = () => new DOMException('Yêu cầu đã hủy.', 'AbortError')

// Share only pending reads; completed data is never cached across mutations or sessions.
export function createReadScheduler(limit = 2) {
  const jobs = new Map<string, ReadJob>()
  const queue: ReadJob[] = []
  let active = 0

  function drain() {
    while (active < limit && queue.length) {
      const job = queue.shift()!
      if (job.controller.signal.aborted || jobs.get(job.key) !== job) continue
      active++
      void Promise.resolve().then(() => job.run(job.controller.signal)).then(
        value => finish(job, null, value), error => finish(job, error),
      )
    }
  }

  function finish(job: ReadJob, error: unknown, value?: unknown) {
    active--
    if (jobs.get(job.key) === job) jobs.delete(job.key)
    if (job.cancelTimer !== undefined) clearTimeout(job.cancelTimer)
    for (const subscriber of job.subscribers) {
      subscriber.removeAbort()
      if (error !== null) subscriber.reject(error)
      else subscriber.resolve(value)
    }
    job.subscribers.clear()
    drain()
  }

  return function schedule<T>(key: string, run: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) return Promise.reject(aborted())
    let job = jobs.get(key)
    if (!job) {
      job = { key, run, controller: new AbortController(), subscribers: new Set() }
      jobs.set(key, job); queue.push(job)
      // Let React StrictMode's cleanup/remount attach to the same read before sending it.
      setTimeout(drain, 0)
    }
    const current = job
    if (current.cancelTimer !== undefined) { clearTimeout(current.cancelTimer); current.cancelTimer = undefined }
    return new Promise<T>((resolve, reject) => {
      const subscriber: Subscriber = {
        resolve: value => resolve(value as T), reject,
        removeAbort: () => signal?.removeEventListener('abort', cancel),
      }
      const cancel = () => {
        subscriber.removeAbort(); current.subscribers.delete(subscriber); reject(aborted())
        if (!current.subscribers.size) current.cancelTimer = setTimeout(() => {
          if (!current.subscribers.size) {
            current.controller.abort()
            if (jobs.get(key) === current) jobs.delete(key)
          }
        }, 0)
      }
      current.subscribers.add(subscriber)
      signal?.addEventListener('abort', cancel, { once: true })
    })
  }
}
