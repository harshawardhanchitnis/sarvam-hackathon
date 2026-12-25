// A camera lens for the film: near and far go soft, bright flour glows a little. The page doesn't use it.
const HEAD = '#version 300 es\nprecision highp float; in vec2 u; out vec4 o; uniform sampler2D a; uniform vec4 blur; uniform vec2 px, dir; uniform float t, glow, dim; uniform vec3 wash;\n';
export function openLens(stage) {
  const { gl, width: W, height: H } = stage.paint, make = src => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 u; void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); u = p; gl_Position = vec4(p*2.-1., 0., 1.); }'], [gl.FRAGMENT_SHADER, HEAD + src]]) { const c = gl.createShader(k); gl.shaderSource(c, s); gl.compileShader(c); if (!gl.getShaderParameter(c, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(c)); gl.attachShader(p, c); } gl.linkProgram(p); return p; };
  // How soft: by distance from the plane that is sharp. blur: strength in pixels, height of the sharp line (0 bottom, 1 top), and how lean the camera is.
  const soft = 'float r = abs(1./(1.-(u.y-blur.y)*blur.z)-1.)*blur.x; r = min(r, 26.); vec3 c = vec3(0); float w = 0.; for(int i = -6; i < 7; i++){ float k = float(i)/6., g = exp(-k*k*2.2); c += textureLod(a, u+dir*k*r, r > 9. ? 1. : 0.).rgb*g; w += g; } c /= w;';
  const first = make(`void main(){ ${soft} o = vec4(c, 1.); }`), last = make(`uniform sampler2D b; void main(){ ${soft} vec3 g = max(vec3(0), textureLod(b, u, 4.).rgb-.62)*.5+max(vec3(0), textureLod(b, u, 5.5).rgb-.55)*.7; c += g*glow; c = mix(c, wash, dim); o = vec4(c, 1.); }`);
  const target = levels => { const x = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { x, f }; };
  const A = target(8), B = target(2), vao = gl.createVertexArray();
  function pass(p, from, to, dir, k) { gl.useProgram(p); const at = n => gl.getUniformLocation(p, n); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, from.x); gl.uniform1i(at('a'), 14); if (at('b')) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, A.x); gl.uniform1i(at('b'), 15); } gl.uniform4f(at('blur'), k.blur ?? 0, k.at ?? .5, k.lean ?? 0, 0); gl.uniform2f(at('dir'), dir[0] / W, dir[1] / H); gl.uniform1f(at('glow'), k.glow ?? .5); gl.uniform1f(at('dim'), k.dim ?? 0); gl.uniform3f(at('wash'), ...(k.wash || [0, 0, 0])); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  return {
    into: A.f,
    // cam: the same one the stage was drawn with. aperture: how shallow the focus is.
    finish(cam, k = {}) {
      gl.bindVertexArray(vao); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, A.x); gl.generateMipmap(gl.TEXTURE_2D);
      const lean = Math.sin(cam.tilt || 0) * H / W / 2.1 / Math.max(.2, Math.cos(cam.tilt || 0)), q = { blur: (k.aperture ?? 60) * (W / 1080), lean, at: k.at ?? .5 + (cam.py || 0) / 2, ...k };
      pass(first, A, B.f, [1, 0], q); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, B.x); gl.generateMipmap(gl.TEXTURE_2D); pass(last, B, null, [0, 1], q);
    },
  };
}
