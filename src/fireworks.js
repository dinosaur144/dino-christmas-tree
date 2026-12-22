import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three'

// The opening's spherical rays, delayed trails and gravity, now timed from the clap.
function makeSparks() {
  const rays = [], seeds = [], colors = []
  const palette = [[1,.72,.24], [1,.96,.82], [1,.34,.54], [.28,.72,1], [.7,.42,1]]
  for (let shell = 0; shell < 3; shell++) {
    for (let i = 0; i < 200; i++) {
      const y = Math.random() * 2 - 1, radius = Math.sqrt(1 - y * y)
      const angle = Math.random() * Math.PI * 2, phase = Math.random()
      const color = palette[i % 3 === 0 ? shell + 2 : i % 2]
      for (let k = 0; k < 9; k++) {
        rays.push(radius * Math.cos(angle), y, radius * Math.sin(angle))
        seeds.push(shell, k / 9, phase)
        colors.push(...color)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rays, 3))
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 3))
  geometry.setAttribute('tint', new Float32BufferAttribute(colors, 3))
  const material = new ShaderMaterial({
    transparent:true, blending:AdditiveBlending, depthWrite:false,
    uniforms:{ time:{value:0}, scale:{value:1}, opacity:{value:1} },
    vertexShader:`
      attribute vec3 seed, tint;
      uniform float time, scale;
      varying vec3 glow;
      void main() {
        float shell = seed.x, lag = seed.y, phase = seed.z;
        float dt = max(0., time - shell * .32 - lag * .19);
        vec2 center = shell < .5 ? vec2(.34,.35) : shell < 1.5 ? vec2(-.245,.59) : vec2(.14,.66);
        float rad = (1. - exp(-dt * 2.8)) * (.28 + phase * .15) * (1. - shell * .16);
        vec3 p = vec3(center.x / projectionMatrix[0][0], center.y / projectionMatrix[1][1], -1.);
        p += (position * rad - vec3(0., dt * dt * .068, 0.)) / projectionMatrix[1][1];
        gl_Position = projectionMatrix * vec4(p * 36., 1.);
        float fade = smoothstep(0.,.06,dt) * (1. - smoothstep(.75,2.25,dt));
        float twinkle = .75 + .48 * sin(time * 15. + phase * 90.);
        glow = tint * (3.6 * fade * pow(1. - lag, 1.35) * twinkle);
        gl_PointSize = scale * (8. - 5. * lag) * (.68 + .55 * phase);
      }`,
    fragmentShader:`
      uniform float opacity;
      varying vec3 glow;
      void main() {
        vec2 p = abs(gl_PointCoord * 2. - 1.);
        float light = exp(-12. * dot(p,p)) + .38 * exp(-24. * min(p.x,p.y) - 2.5 * max(p.x,p.y));
        gl_FragColor = vec4(glow * light, opacity);
      }`
  })
  const sparks = new Points(geometry, material)
  sparks.frustumCulled = false
  return sparks
}

export function fireworks(scene, reduced) {
  let sparks, start
  return {
    burst() {
      start = performance.now()
      if (sparks) {
        sparks.visible = true
        return
      }
      sparks = makeSparks()
      scene.camera.add(sparks)
      sparks.onBeforeRender = () => {
        const t = (performance.now() - start) / 1000
        const u = sparks.material.uniforms
        u.scale.value = scene.renderer.domElement.height / 720
        u.time.value = reduced.matches ? 1.05 : t
        u.opacity.value = reduced.matches ? Math.max(0, Math.min(1, t * 5, (1.1 - t) * 4)) : 1
        if (t > (reduced.matches ? 1.1 : 3.1)) sparks.visible = false
      }
    },
    stop() {
      if (!sparks) return
      sparks.removeFromParent()
      sparks.geometry.dispose()
      sparks.material.dispose()
      sparks = null
    }
  }
}
