// look.js — the "toy-avatar game render" look measured from the reference:
//   ambient occlusion in every corner and contact, darker / higher-contrast mid-tones, slightly muted saturation,
//   cool (bluish) shadows, warm lights, a soft vignette and a little grain.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, sat: { value: 1.0 }, contrast: { value: 1.12 }, vig: { value: .3 }, grain: { value: .022 },
    coolShadows: { value: new THREE.Vector3(-.012, .0, .03) }, warmHigh: { value: new THREE.Vector3(.02, .01, -.015) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, sat, contrast, vig, grain; uniform vec3 coolShadows, warmHigh; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 13.1) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(.299, .587, .114));
      c = mix(vec3(l), c, sat);
      c = (c - .5) * contrast + .5;
      c += coolShadows * (1. - smoothstep(.0, .55, l)) + warmHigh * smoothstep(.55, 1., l);
      vec2 q = (vUv - .5) * vec2(1.0, .62);
      c *= 1. - vig * smoothstep(.18, .62, length(q) * 1.25);
      c += (hash(vUv * 1000.) - .5) * grain;
      gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
    }`,
};

export function makeLook({ renderer, scene, cam, W, H }, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(renderer, rt); comp.setPixelRatio(1); comp.setSize(W, H);
  comp.addPass(new RenderPass(scene, cam));
  const ao = new GTAOPass(scene, cam, W, H);
  ao.updateGtaoMaterial({ radius: opts.aoRadius ?? .55, distanceExponent: 1.2, thickness: 1.5, scale: 1.25, samples: 16, distanceFallOff: 1 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  ao.blendIntensity = opts.ao ?? 1.0;
  comp.addPass(ao);
  comp.addPass(new OutputPass());                   // tone mapping + sRGB
  const grade = new ShaderPass(Grade); comp.addPass(grade);
  let n = 0;
  return {
    grade, ao,
    render() { grade.uniforms.time.value = (n++ % 97) * .37; renderer.shadowMap.needsUpdate = true; comp.render(); },
  };
}
