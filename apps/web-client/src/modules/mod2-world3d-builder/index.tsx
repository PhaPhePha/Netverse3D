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
const DEFAULT_SCALE = 0.36;
const {gridWidth, gridDepth, spawnPoint} = defaultLayout;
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
function LocalAvatar({
  url,
  scale,
}:{
  url: string;
  scale:number;
  }){
  const{ scene} = useGLTF(url);

  return(
  <primitive
   object={scene}
   position={[7,0,5.5]}
   scale={scale}
   />
  );
}
type AvatarPosition = [number, number, number];
type AvatarRenderMode = 'mesh' | 'instanced';

const AVATAR_COUNTS = [10,25,50,100] as const;

function createAvatarPositions(count: number): AvatarPosition[]{
  return Array.from({length: count}, (_, index) =>{
    const column = index%10;
    const row = Math.floor(index/10);
    return [2+ column*1.55, 0, 9.4 + row*0.52];
  });
}
function MeshAvatar({url,count}:{url:string; count:number}){
  const{scene} = useGLTF(url);
  const positions = useMemo(() => createAvatarPositions(count), [count]);

  const avatars = useMemo(
    () => positions.map(() => scene.clone(true)),
    [scene, positions],
  );

  return(
    <group dispose={null}>
      {avatars.map((avatar, index) =>(
        <group key={avatar.uuid} position={positions[index]} scale={0.36}>
          <primitive object={avatar} />
          </group>
      ))}
    </group>
  );
}
function InstancedAvatar({url,count}: {url: string; count: number}){
  const{ scene} = useGLTF(url);
  const positions = useMemo(() => createAvatarPositions(count), [count])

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
        <AvatarMeshInstance
        key = {mesh.uuid}
        sourceMesh = {mesh}
        positions ={positions}
         />
      ))}
    </group>
  );
}
function AvatarMeshInstance({
  sourceMesh,
   positions,
}: {
  sourceMesh: Mesh
  positions: AvatarPosition[];
}){
  const instanceRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const instance = instanceRef.current;
    if(!instance)return;

    sourceMesh.updateWorldMatrix(true, false);

    const placement = new Object3D();
    const instanceMatrix = new Matrix4();

    positions.forEach(([x,y,z], index) =>{
      placement.position.set(x,y,z);
      placement.scale.setScalar(0.36);
      placement.updateMatrix();

      instanceMatrix.multiplyMatrices(
        placement.matrix,
        sourceMesh.matrixWorld
      );
      instance.setMatrixAt(index, instanceMatrix);
    });
    instance.count = positions.length;
    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
  }, [sourceMesh, positions]);

  return(
    <instancedMesh
     ref = {instanceRef}
     args = {[
      sourceMesh.geometry,
      sourceMesh.material,
      100,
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
  const [avatarCount, setAvatarCount] = useState(10);
  const [avatarRenderMode, setAvatarRenderMode] = useState<AvatarRenderMode>('instanced')
  const [modelScale, setModelScale] = useState(DEFAULT_SCALE);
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
      <div style={{ marginTop: 8, marginBottom: 8 }}>
  <label>
    Scale:{" "}
    <input
      type="number"
      min={0.01}
      max={10}
      step={0.01}
      value={modelScale}
      onChange={(event) => {
        const value = event.currentTarget.valueAsNumber;

        if (value >= 0.01 && value <= 10) {
          setModelScale(value);
        }
      }}
      style={{ width: 80 }}
    />
  </label>

  <button
    type="button"
    onClick={() =>
      setModelScale((prev) =>
        Math.max(0.01, Number((prev - 0.1).toFixed(2)))
      )
    }
  >
    −
  </button>

  <button
    type="button"
    onClick={() =>
      setModelScale((prev) =>
        Math.min(10, Number((prev + 0.1).toFixed(2)))
      )
    }
  >
    +
  </button>

  <button
    type="button"
    onClick={() => setModelScale(DEFAULT_SCALE)}
  >
    Đặt lại
  </button>
</div>
      <div>
        <span> So Avatar MinIO: </span>
        {AVATAR_COUNTS.map((count) => (
          <button
            key ={count}
            type = "button"
            aria-pressed = {avatarCount === count}
            onClick={() => setAvatarCount(count)}
          >
            {count}
          </button>
        ))}
      </div>
      <div>
        <span> Che do avatar MinIO</span>
        <button
        type="button"
        aria-pressed={avatarRenderMode==='mesh'}
        onClick={() => setAvatarRenderMode('mesh')}
        >
          Mesh
        </button>
        <button
        type = "button"
        aria-pressed = {avatarRenderMode === 'instanced'}
        onClick={() => setAvatarRenderMode('instanced')}
        >
          InstancedMesh
        </button>
      </div>
      <div style = {{height: 480, width: '100%'}}>
        <Canvas camera = {{ position: [22,18,24], fov: 45}}>
          <color attach = "background" args = {['#182230']} />
          <ambientLight intensity = {0.4}/>
          <directionalLight position = {[3,5,2]} intensity = {2} />

          <mesh position ={[gridWidth /2, -0.05, gridDepth /2]}>
            <boxGeometry args = {[gridWidth, 0.1, gridDepth]} />
            <meshStandardMaterial color = "#607080" />
          </mesh>
          <mesh position={[spawnPoint.gridX,0.02, spawnPoint.gridZ]}>
            <cylinderGeometry args={[0.35,0.35,0.04,32]} />
            <meshBasicMaterial color="#facc15" />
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
              {avatarUrl === MINIO_AVATAR_URL ? (
                avatarRenderMode === 'mesh' ? (
                  <MeshAvatar url={avatarUrl} count={avatarCount} />
                ): (
                  <InstancedAvatar url={avatarUrl} count={avatarCount} />
                  )
                ) : (
                  <LocalAvatar
                  url={avatarUrl}
                  scale = {modelScale}
                  />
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
