// Décode le film une seule fois et renvoie chaque image. (Moteur repris de Motionsites-AI/barbershop-walk-in, licence MIT.)
importScripts('mp4box.all.min.js');
onmessage = async e => {
  const { url, cw, ch } = e.data;
  try {
    const buf = await (await fetch(url)).arrayBuffer(); buf.fileStart = 0;
    const mp4 = MP4Box.createFile(); let track = null; const samples = [];
    mp4.onReady = info => { track = info.videoTracks[0]; mp4.setExtractionOptions(track.id, null, { nbSamples: 100000 }); mp4.start(); };
    mp4.onSamples = (id, u, s) => { for (const x of s) samples.push(x); };
    mp4.appendBuffer(buf); mp4.flush();
    const entry = mp4.getTrackById(track.id).mdia.minf.stbl.stsd.entries[0], box = entry.avcC || entry.hvcC;
    const ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN); box.write(ds);
    const desc = new Uint8Array(ds.buffer, 8);
    const rang = new Map(samples.map(s => s.cts).sort((a, b) => a - b).map((c, i) => [Math.round(c * 1e6 / samples[0].timescale), i]));
    postMessage({ count: samples.length });
    const oc = new OffscreenCanvas(cw, ch), x = oc.getContext('2d'), jobs = [];
    const tx = new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true }); let prev = null;
    const dec = new VideoDecoder({
      output: f => {
        const i = rang.get(f.timestamp) ?? 0; x.drawImage(f, 0, 0, cw, ch); tx.drawImage(f, 0, 0, 32, 18); f.close();
        const px = tx.getImageData(0, 0, 32, 18).data; let d = 0;
        if (prev) { for (let k = 0; k < px.length; k += 4) d += Math.abs(px[k] - prev[k]) + Math.abs(px[k + 1] - prev[k + 1]); d /= 1152; }
        prev = px;
        jobs.push(oc.convertToBlob({ type: 'image/jpeg', quality: .9 }).then(blob => postMessage({ i, blob, d })));
      },
      error: err => postMessage({ err: String(err) })
    });
    dec.configure({ codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height, description: desc });
    for (const s of samples) dec.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: Math.round(s.cts * 1e6 / s.timescale), duration: s.duration * 1e6 / s.timescale, data: s.data }));
    await dec.flush(); await Promise.all(jobs); dec.close(); postMessage({ done: true });
  } catch (err) { postMessage({ err: String(err) }); }
};
