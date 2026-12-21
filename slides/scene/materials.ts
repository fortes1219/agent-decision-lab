import { Color, ShaderMaterial, Vector3, DoubleSide } from 'three'

// Analytic studio lights. A shared environment keeps reflections continuous
// across the separate turned, anodized and ground parts without an HDR file.
const vertexShader = `
  varying vec3 pos, norm;
  void main() {
    pos = (modelMatrix * vec4(position,1.)).xyz;
    norm = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(pos,1.);
  }
`
const studio = `
  varying vec3 pos, norm;
  uniform vec3 keyLight, rimLight;
  float strip(vec3 r, vec3 axis, float spread) {
    return exp((dot(r,normalize(axis))-1.) * spread);
  }
  vec3 environment(vec3 r) {
    vec3 warm=vec3(1.,.68,.46), blue=vec3(.49,.7,1.);
    float a=atan(r.z,r.x);
    float streak=pow(abs(sin(a*3.+.45)),14.)+.22*pow(abs(cos(a*7.)),22.);
    return vec3(.012,.019,.031)
      + blue * (.19+streak) * smoothstep(-.3,.9,r.y)
      + mix(blue,warm,smoothstep(-.5,.7,r.x))*streak*1.75*exp(-3.*r.y*r.y)
      + warm * strip(r,keyLight,12.)*3.
      + blue * strip(r,rimLight,21.)*4.
      + vec3(2.4)*strip(r,vec3(.3,.85,.4),46.)
      + warm * .65 * exp(-130.*pow(abs(r.y-.17),2.));
  }
  float grain(vec2 p) {
    vec3 v = fract(p.xyx * .1031);
    v += dot(v, v.yzx + 33.33);
    return fract((v.x+v.y)*v.z);
  }
`
function shader(body: string, uniforms: Record<string, { value: unknown }>) {
  return new ShaderMaterial({
    vertexShader,
    side: DoubleSide,
    uniforms: {
      ...uniforms,
      keyLight: { value: new Vector3(-0.8, 0.55, -0.5) },
      rimLight: { value: new Vector3(0.35, 0.4, -1) },
    },
    fragmentShader:
      studio +
      body +
      `
      void main() {
        vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.);
        vec3 eye=normalize(cameraPosition-pos);
        vec3 light=shade(n,eye,reflect(-eye,n));
        gl_FragColor=vec4(light/(.96+.56*light),1.);
        #include <colorspace_fragment>
      }`,
  })
}
export function metal(rgb: number, polish = 1, turned = false) {
  return shader(
    `
    uniform vec3 tint;
    uniform float gloss;
    uniform bool turned;
    vec3 shade(vec3 n,vec3 eye,vec3 r) {
      float radial=length(pos.xz);
      float angle=atan(pos.z,pos.x);
      float edge=pow(1.-abs(dot(eye,n)),3.);
      float top=max(n.y,0.);
      float diffuse=.05+.38*top+.16*max(dot(n,normalize(keyLight)),0.);
      float noise=grain(floor(vec2(pos.x+pos.y,pos.z)*410.));
      vec3 light=environment(r);
      if (turned && top>.98) {
        float band=.2+pow(abs(cos(3.*angle+.6)),3.)*.8+pow(abs(sin(angle+1.)),18.);
        light=mix(vec3(.5,.68,.9),vec3(1.,.84,.72),.5+.5*sin(2.*angle))*band;
        noise=.45*noise+.55*grain(vec2(floor(radial*455.),0.));
      }
      float occlusion=clamp(1.+pos.y*.58,.15,1.);
      vec3 result=tint*(diffuse + light*gloss) + .25*edge*light;
      return result * (.8+.4*noise) * occlusion;
    }`,
    { tint: { value: new Color(rgb) }, gloss: { value: polish }, turned: { value: turned } },
  )
}
export function glass() {
  return shader(
    `
    uniform float roll;
    vec3 shade(vec3 n,vec3 eye,vec3 r) {
      float cosI=clamp(dot(n,eye),0.,1.);
      float fresnel=.07+.93*pow(1.-cosI,3.);
      // Approximate exit ray through a solid sphere and the rail below it.
      vec3 inside=refract(-eye,n,1./1.51);
      vec3 exitNormal=normalize(n-2.*dot(inside,n)*inside);
      vec3 ray=refract(inside,-exitNormal,1.51);
      vec3 refracted=environment(ray)*.22+vec3(.028,.043,.066);
      float caustic=pow(1.-abs(cosI-.39),14.);
      refracted+=vec3(1.,.38,.06)*(.74*caustic+strip(ray,vec3(-.5,-.66,-.52),30.));
      vec3 shine=environment(r)+vec3(4.)*strip(r,vec3(-.5,.6,-.14),130.);
      float mark=strip(n,vec3(.4,cos(roll),sin(roll)),920.);
      float softbox=strip(r,vec3(-.34,.72,.28),85.)+strip(r,vec3(.8,-.46,.45),68.);
      return mix(refracted*.48,shine,fresnel)+shine*.08+vec3(softbox*3.+mark*.6+pow(1.-cosI,8.));
    }`,
    { roll: { value: 0 } },
  )
}
