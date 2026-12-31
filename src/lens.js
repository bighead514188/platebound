import * as T from 'three'

// Both cameras reuse the same colour and depth buffers. Process their images
// separately so the edge of the opposite viewport is never sampled.
export function makeLens(renderer) {
  const buffer = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    samples: 2,
  })
  const quad = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    frame: { value: buffer.texture },
    depth: { value: buffer.depthTexture },
    pixel: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    focus: { value: 8 },
  }
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D frame,depth;
      uniform vec2 pixel,clip;
      uniform float focus;
      // Limit individual specular samples before scattering them across
      // the bloom kernel. A tiny metal highlight can exceed half-float range.
      vec3 sampleFilm(vec2 st){
        vec3 value=texture2D(frame,st).rgb;
        if(any(isnan(value)))return vec3(.13);
        return clamp(value,0.,6.);
      }
      float distanceAt(vec2 at){
        float d=texture2D(depth,at).r;
        return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
      }
      void main(){
        float d=distanceAt(coord);
        float radius=smoothstep(focus+3.,focus+32.,d)*.0064;
        radius+=.005*(1.-smoothstep(1.,3.2,d));
        vec2 stepSize=pixel/pixel.y;
        vec3 base=sampleFilm(coord);
        float ao=0.;
        vec3 glow=vec3(0.);
        vec3 col=base;
        float weight=1.;
        for(int i=0;i<12;i++){
          float j=float(i);
          vec2 v=vec2(cos(j*2.39996),sin(j*2.39996))*sqrt((j+1.)/12.)*stepSize;
          if(radius>.0002){
            vec2 uv=coord+v*radius;
            float w=1.-smoothstep(1.,4.,d-distanceAt(uv));
            col+=sampleFilm(uv)*w;
            weight+=w;
          }
          vec3 bright=min(vec3(2.2),sampleFilm(coord+v*.021));
          glow+=bright*smoothstep(.74,2.2,dot(bright,vec3(.3,.6,.1)));
          float diff=d-distanceAt(coord+v*.009);
          ao+=smoothstep(.017,.12,diff)*(1.-smoothstep(.25,1.0,diff));
        }
        col/=weight;
        col*=1.-ao*.051*(1.-smoothstep(10.,22.,d));
        col+=glow*.009;
        vec2 center=coord-.5;
        float corner=dot(center,center);
        col*=1.08-.96*corner;
        float gray=dot(col,vec3(.2126,.7152,.0722));
        col=mix(vec3(gray),col,.91);
        col=mix(col*vec3(.82,.96,1.09),col*vec3(1.06,1.01,.96),smoothstep(.022,.51,gray));
        gl_FragColor=vec4(clamp(col,0.,12.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
        gl_FragColor.rgb=(gl_FragColor.rgb-.48)*1.085+.48+grain*.013;
      }
    `,
  })
  quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  return (scene, camera, x, w, h, enabled, focus = 9, y = 0) => {
    if (enabled) {
      const ratio = renderer.getPixelRatio()
      // Keep the shared target the same size for both halves of odd-sized displays.
      const width = Math.max(1, Math.round((x ? x : w) * ratio)),
        height = Math.max(1, Math.round((y || h) * ratio))
      buffer.setSize(width, height)
      uniforms.pixel.value.set(1 / width, 1 / height)
      uniforms.clip.value.set(camera.near, camera.far)
      uniforms.focus.value = focus
      renderer.setRenderTarget(buffer)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
    }
    renderer.setViewport(x, y, w, h)
    renderer.setScissor(x, y, w, h)
    renderer.render(enabled ? quad : scene, enabled ? lens : camera)
  }
}
