// Penghubung kejadian per pengguna. Satu proses, tanpa Redis:
// cukup selama API berjalan sebagai satu instans.
//
// Pelanggan: { send(event, data), close() }

const createEventBus = () => {
  const subscribers = new Map(); // userId -> Set<pelanggan>

  const subscribe = (userId, subscriber) => {
    let set = subscribers.get(userId);
    if (!set) subscribers.set(userId, (set = new Set()));
    set.add(subscriber);

    return () => {
      const current = subscribers.get(userId);
      if (!current) return;
      current.delete(subscriber);
      if (current.size === 0) subscribers.delete(userId);
    };
  };

  const count = (userId) => subscribers.get(userId)?.size ?? 0;
  const hasSubscribers = (userId) => count(userId) > 0;

  // Satu pelanggan yang gagal tidak boleh mengganggu yang lain
  const publish = (userId, event, data) => {
    for (const subscriber of [...(subscribers.get(userId) ?? [])]) {
      try {
        subscriber.send(event, data);
      } catch (err) {
        console.error('Gagal mengirim kejadian realtime:', err.message);
      }
    }
  };

  // Dipakai saat server dimatikan: klien akan tersambung ulang ke instans baru
  const closeAll = () => {
    for (const set of [...subscribers.values()]) {
      for (const subscriber of [...set]) {
        try {
          subscriber.close();
        } catch {
          // diabaikan: koneksi sudah putus
        }
      }
    }
  };

  return { subscribe, publish, count, hasSubscribers, closeAll };
};

module.exports = createEventBus();
module.exports.createEventBus = createEventBus;
