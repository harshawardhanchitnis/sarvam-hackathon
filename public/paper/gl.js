// The few WebGL2 helpers the paper needs.
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// A program for the graphics card: { p, u: { every uniform: its place }, done }. Several are built at once as long as nobody asks how far
// they are, so it asks nothing until u is needed. done: true when that would no longer make anybody wait
export function program(gl, vertex, fragment) {
  const p = gl.createProgram(),
    parts = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ].map(([type, source]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
  gl.linkProgram(p);
  const status = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
  let u = null;
  return {
    p,
    get done() {
      return !!u || !status || gl.getProgramParameter(p, status) || gl.isContextLost();
    },
    get u() {
      if (u) return u;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(p));
      u = {};
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i--;) {
        const { name } = gl.getActiveUniform(p, i),
          short = name.replace('[0]', '');
        u[short] = gl.getUniformLocation(p, name);
      }
      return u;
    },
  };
}
export function grid(gl, nx, ny) {
  // a flat sheet of nx by ny cells, 0 to 1 each way
  const at = [],
    tri = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) at.push(i / nx, j / ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        b = a + nx + 1;
      tri.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(at), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
  return { vao, n: tri.length };
}
export function texture(gl, { smooth = false } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  if (smooth) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
export function upload(gl, t, picture, { premultiply = false, smooth = false } = {}) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  if (smooth) gl.generateMipmap(gl.TEXTURE_2D);
}
