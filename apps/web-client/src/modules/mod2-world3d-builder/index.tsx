/**
 * MODULE 2 (3D World & Café World Builder): Lê Hoàng Anh - 052206016037
 * Phụ trách: Cảnh Three.js/R3F, InstancedMesh bàn ghế/PC, Avatar LOD (≥ 30 FPS @ 100 người) & 3D Grid Builder.
 */
import {Component,Suspense, useEffect,useRef, useState,useLayoutEffect, useMemo} from 'react';
import type {ReactNode} from 'react';
import {Html, OrbitControls, useGLTF} from '@react-three/drei';
import { useFrame, Canvas } from '@react-three/fiber';
import defaultLayout from '../../../../../packages/contracts/layout/default-cafe-layout.json';
import { InstancedMesh, Matrix4, Mesh, Object3D } from 'three';

const MINIO_AVATAR_URL = 'http://localhost:9000/netverse-assets/kan-12/avatar/avatar-benchmark-static-01.glb';
const {gridWidth, gridDepth} = defaultLayout;
const stations = defaultLayout.objects.filter(
  (object) => object.category === 'PC_STATION',
);
class AvatarErrorBoundary extends Component<
  { children: ReactNode},
  {hasError: boolean}
>{
  state = {hasError: false};
  static getDerivedStateFromError(){
    return {hasError: true};
  }

  render(){
    if(this.state.hasError){
      return <Html center> Không tỉa được avatar. Hãy kiểm tra URL hoặc MinIO</Html>
    }

    return this.props.children;
  }
}
function LocalAvatar({url}: {url: string}){
  const{ scene} = useGLTF(url);

  return<primitive object={scene} position={[7,0,5.5]} scale={0.36}/>;
}
const AVATAR_POSITIONS: [number, number, number][] = [
  [7,0,5.5],
  [9,0,5.5],
  [11,0,5.5],
];
function InstancedAvatar({url}:{url:string}){
  const{ scene} = useGLTF(url);

  const sourceMeshes = useMemo(() =>{
    const meshes: Mesh[] = [];
    scene.traverse((object) =>{
      if(object instanceof Mesh) meshes.push(object);
    });
    return meshes;
  }, [scene]);

  return(
    <group>
      {sourceMeshes.map((mesh) =>(
        <AvatarMeshInstance key = {mesh.uuid} sourceMesh = {mesh} />
      ))}
    </group>
  );
}
function AvatarMeshInstance({sourceMesh}: {sourceMesh: Mesh}){
  const instanceRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const instance = instanceRef.current;
    if(!instance)return;

    sourceMesh.updateWorldMatrix(true, false);

    const placement = new Object3D();
    const instanceMatrix = new Matrix4();

    AVATAR_POSITIONS.forEach(([x,y,z], index) =>{
      placement.position.set(x,y,z);
      placement.scale.setScalar(0.36);
      placement.updateMatrix();

      instanceMatrix.multiplyMatrices(
        placement.matrix,
        sourceMesh.matrixWorld
      );
      instance.setMatrixAt(index, instanceMatrix);
    });

    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
  }, [sourceMesh]);

  return(
    <instancedMesh
     ref = {instanceRef}
     args = {[
      sourceMesh.geometry,
      sourceMesh.material,
      AVATAR_POSITIONS.length,
     ]}
    />
  );
}
type RenderStats = {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
};
function PerformanceMonitor({onSample,}: {
  onSample: (stats: RenderStats) => void;
}){
  const sample = useRef({seconds: 0 , frames:0});
  useFrame(({ gl }, delta) =>{
    const window = sample.current;
    window.seconds += delta;
    window.frames +=1;

    if(window.seconds <1) return;

    const{ calls, triangles} = gl.info.render;

    onSample({
      fps:window.frames / window.seconds,
      frameTimeMs: (window.seconds*1000) / window.frames,
      drawCalls: calls,
      triangles,
    });

    window.seconds = 0;
    window.frames = 0;
  });
  return null;

}
export function CafeWorld3DCanvas() {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [renderStats, setrenderStats] = useState<RenderStats | null>(null);
  useEffect(() =>{
    if(!avatarUrl) return;

    return () => {
      useGLTF.clear(avatarUrl);
      if(avatarUrl.startsWith('blob:')){
      URL.revokeObjectURL(avatarUrl);
      }
    };

  },[avatarUrl]);
  return (
    <section style = {{ minWidth: 0}}>
      <h3> Không gian tiệm Net 3D</h3>
      <label>
        Chọn avatar GLB
        <input
        type = "file"
        accept = ".glb"
        onChange={(event) =>{
          const file = event.currentTarget.files?.[0];
          if(file) setAvatarUrl(URL.createObjectURL(file));
        }}/>
        <button type = "button" onClick={() => setAvatarUrl(MINIO_AVATAR_URL)}>
          Tai avatar tu MinIO
        </button>
      </label>
      <div style = {{height: 480, width: '100%'}}>
        <Canvas camera = {{ position: [22,18,24], fov: 45}}>
          <color attach = "background" args = {['#182230']} />
          <ambientLight intensity = {0.4}/>
          <directionalLight position = {[3,5,2]} intensity = {2} />

          <mesh position ={[gridWidth /2, -0.05, gridDepth /2]}>
            <boxGeometry args = {[gridWidth, 0.1, gridDepth]} />
            <meshStandardMaterial color = "#607080" />
          </mesh>

          {stations.map((station) => {
            const {gridX, gridZ, footprintW, footprintD, rotationDeg} = station;
            const swapsAxes = rotationDeg === 90 || rotationDeg ===270;
            

          const gridWidth = swapsAxes ? footprintD: footprintW;
          const gridDepth = swapsAxes ? footprintW: footprintD;

          return(
            <mesh
              key={station.instanceId}
              position={[gridX + gridWidth /2, 0.5, gridZ + gridDepth /2]}
              rotation={[0, rotationDeg * Math.PI / 180, 0]}
              >
                <boxGeometry args ={[footprintW,1,footprintD]} />
                <meshStandardMaterial color = "#55c2ff" />
              </mesh>
          );
          })}
          {avatarUrl && (
            <AvatarErrorBoundary  key={avatarUrl}>
            <Suspense fallback = {<Html center> Dang tai Avatar...</Html>}>
              {avatarUrl === MINIO_AVATAR_URL ?(
                <InstancedAvatar url={avatarUrl} />
              ): (
                <LocalAvatar url={avatarUrl} />
              )}
            </Suspense>
            </AvatarErrorBoundary>
          )}
          <OrbitControls target={[gridWidth /2, 0, gridDepth /2]} enableDamping />
          <PerformanceMonitor onSample = {setrenderStats}/>
        </Canvas>
      </div>
      <p>
  {renderStats
    ? `FPS: ${renderStats.fps.toFixed(1)} | Frame time: ${renderStats.frameTimeMs.toFixed(1)} ms | Draw calls: ${renderStats.drawCalls} | Tam giác: ${renderStats.triangles}`
    : 'Đang đo hiệu năng…'}
      </p>
    </section>
    
  );
}
