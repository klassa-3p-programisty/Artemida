import { validateFile } from './file.validation.js';
it.each(['../essay.txt', '..\\essay.txt', 'x\r\n.txt', 'x\u202e.txt'])(
  'rejects unsafe filename %s',
  async (originalname) => {
    await expect(
      validateFile({
        originalname,
        mimetype: 'text/plain',
        buffer: Buffer.from('x'),
      }),
    ).rejects.toThrow('Unsafe filename');
  },
);
it.each(['txt', 'text'])(
  'allows UTF-8 %s and rejects binary bytes',
  async (ext) => {
    const originalname = 'essay.' + ext,
      mimetype = 'text/plain';
    await expect(
      validateFile({
        originalname,
        mimetype,
        buffer: Buffer.from('Łódź\r\nАлгебра'),
      }),
    ).resolves.toMatchObject({ fileName: originalname });
    await expect(
      validateFile({ originalname, mimetype, buffer: Buffer.from([0, 1, 2]) }),
    ).rejects.toThrow();
  },
);
it('checks image bytes, not just the extension', async () => {
  const buffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  const upload = { originalname: 'one.png', mimetype: 'image/png', buffer };
  await expect(validateFile(upload)).resolves.toMatchObject({
    fileSize: buffer.length,
  });
  await expect(
    validateFile({ ...upload, buffer: buffer.subarray(0, 20) }),
  ).rejects.toThrow();
});
