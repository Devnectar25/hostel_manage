/** Where the phone is, or null if that is not allowed or takes longer than `ms`. */
export const position = (ms) => new Promise((ok) => { if (!navigator.geolocation) ok(null); else navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(null), { enableHighAccuracy: true, timeout: ms, maximumAge: 30_000 }); });
