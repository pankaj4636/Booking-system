async function call(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      keepalive: method === 'DELETE',
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the booking server. Check your connection and try again.'), { status: 0 });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong. Try again.'), { status: res.status, seats: data.seats });
  return data;
}

export const api = {
  events: () => call('GET', '/events'),
  show: (id) => call('GET', `/shows/${encodeURIComponent(id)}`),
  hold: (id, seats) => call('POST', `/shows/${encodeURIComponent(id)}/holds`, { seats }),
  release: (holdId) => call('DELETE', `/holds/${holdId}`),
  book: (details) => call('POST', '/bookings', details),
  find: (ref, email) => call('POST', '/bookings/find', { ref, email }),
  cancel: (ref, email) => call('POST', '/bookings/cancel', { ref, email }),
  live: (id) => new EventSource(`/api/shows/${encodeURIComponent(id)}/live`),
};
