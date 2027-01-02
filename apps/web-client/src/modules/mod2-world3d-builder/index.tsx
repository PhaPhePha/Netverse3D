/**
 * MODULE 2 (3D World & Café World Builder): Lê Hoàng Anh - 052206016037
 * Phụ trách: Cảnh Three.js/R3F, InstancedMesh bàn ghế/PC, Avatar LOD (≥ 30 FPS @ 100 người) & 3D Grid Builder.
 */
import {Component,Suspense, useEffect,useRef, useState,useLayoutEffect, useMemo} from 'react';
import type {ReactNode} from 'react';
import {Html, OrbitControls, useGLTF} from '@react-three/drei';
import { useFrame, Canvas} from '@react-three/fiber';
import defaultLayout from '../../../../../packages/contracts/layout/default-cafe-layout.json';
import { InstancedMesh, Matrix4, Mesh, Object3D } from 'three';
import { RoomFloor } from './components/RoomFloor';
import { RoomWalls } from './components/RoomWalls';
import { SpawnMarker } from './components/SpawnMarker';
import { StationPlaceholders } from './components/StationPlaceholders';
import { FurnitureModel } from './components/FurnitureModel';
import { PCStation } from './components/PCStation';
import { Player } from './components/Player';
import {
    MobileJoystick,
    type JoystickInput,
} from './components/MobileJoystick';
import { createStationBounds } from './utils/collision';

const MINIO_AVATAR_URL =
    `http://${window.location.hostname}:9000/netverse-assets/kan-12/avatar/avatar-benchmark-static-01.glb`;
const DEFAULT_SCALE = 0.36;
const {gridWidth, gridDepth, spawnPoint} = defaultLayout;
const stations = defaultLayout.objects.filter(
  (object) => object.category === 'PC_STATION',
);
const stationBounds = stations.map(createStationBounds);
const firstStation = stations.find(
  (station) => station.instanceId === 'pc-01',
);
const remainingStations = stations.filter(
  (station) => station.instanceId !== 'pc-01',
);
class AvatarErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode},
  {hasError: boolean}
>{
  state = {hasError: false};
  static getDerivedStateFromError(){
    return {hasError: true};
  }

  render(){
    if(this.state.hasError){
      return this.props.fallback ?? (
       <Html center> Không tải được avatar. Hãy kiểm tra URL hoặc MinIO</Html>
    );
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
  const [isFurniture, setIsFurniture] = useState(false);
  const [deskUrl, setDeskUrl] = useState<string | null>(null);
  const [chairUrl, setChairUrl] = useState<string | null>(null);
  const joystickRef = useRef<JoystickInput>({
    x: 0,
    z: 0,
  });
  useEffect(() =>{
    if(!avatarUrl || !avatarUrl.startsWith('blob:')){
       return;
    }

    return () => {
      useGLTF.clear(avatarUrl);
      URL.revokeObjectURL(avatarUrl);
    };

  },[avatarUrl]);

  useEffect(() =>{
    if(!deskUrl) return;

    return () => {
      useGLTF.clear(deskUrl);
      URL.revokeObjectURL(deskUrl);
    };
  },[deskUrl]);
  useEffect(() =>{
    if(!chairUrl) return;

    return () => {
      useGLTF.clear(chairUrl);
      URL.revokeObjectURL(chairUrl);
    };
  },[chairUrl]);
  return (
    <section
    style={{
        minWidth: 0,
        minHeight: 0,
        height: '100%',
        overflowY: 'auto',
        overflowX: 'hidden',
        paddingRight: 24,
    }}
    >
      <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            minHeight: 240,
        }}
      >
        <Canvas camera = {{ position: [22,18,24], fov: 45}}>
          <color attach = "background" args = {['#182230']} />
          <ambientLight intensity = {0.4}/>
          <directionalLight position = {[3,5,2]} intensity = {2} />

          <RoomFloor
            gridWidth={gridWidth}
            gridDepth={gridDepth}
          />
          <RoomWalls
            gridWidth={gridWidth}
            gridDepth={gridDepth}
          />
          {avatarUrl ===  null ? (
            <AvatarErrorBoundary
              fallback={<SpawnMarker spawnPoint={spawnPoint} />}
            >
              <Suspense
                fallback={<SpawnMarker spawnPoint={spawnPoint} />}
              >
                <Player
                  url={MINIO_AVATAR_URL}
                  spawnPoint={spawnPoint}
                  gridWidth={gridWidth}
                  gridDepth={gridDepth}
                  stationBounds={stationBounds}
                  joystickRef={joystickRef}
                  scale={DEFAULT_SCALE}
                  rotationY={Math.PI}
                />
              </Suspense>
            </AvatarErrorBoundary>
          ) :(
            <SpawnMarker spawnPoint={spawnPoint} />
          )}
          {firstStation && deskUrl && chairUrl ? (
            <>
              <StationPlaceholders stations={remainingStations} />

              <AvatarErrorBoundary
              key={`${deskUrl}-${chairUrl}`}
              fallback={
                <StationPlaceholders stations={[firstStation]} />
              }
              >
                <Suspense
                fallback={
                  <StationPlaceholders stations={[firstStation]} />
                }
                >
                  <PCStation
                    deskUrl={deskUrl}
                    chairUrl={chairUrl}
                    position={[
                      firstStation.gridX + firstStation.footprintW/2,
                      0,
                      firstStation.gridZ + firstStation.footprintD/2,
                    ]}
                    rotationY={
                      firstStation.rotationDeg* Math.PI /180
                    }
                    />
                </Suspense>
              </AvatarErrorBoundary>
            </>
          ) : (
            <StationPlaceholders stations={stations} />
          )}
          {avatarUrl && (
            <AvatarErrorBoundary  key={avatarUrl}>
            <Suspense fallback = {<Html center> Dang tai Avatar...</Html>}>
              {avatarUrl === MINIO_AVATAR_URL ? (
                avatarRenderMode === 'mesh' ? (
                  <MeshAvatar url={avatarUrl} count={avatarCount} />
                ): (
                  <InstancedAvatar url={avatarUrl} count={avatarCount} />
                  )
                ) : isFurniture ? (
                  <FurnitureModel
                    url={avatarUrl}
                    position={[10,0,10]}
                    scale={modelScale}
                  />
                ) : (
                  <LocalAvatar
                    url = {avatarUrl}
                    scale={modelScale}
                  />
              )}
            </Suspense>
            </AvatarErrorBoundary>
          )}
          {avatarUrl !== null && (
            <OrbitControls
              target={[gridWidth / 2, 0, gridDepth / 2]}
              enableDamping
            />
          )}
          <PerformanceMonitor onSample = {setrenderStats}/>
        </Canvas>

        {avatarUrl === null && (
          <MobileJoystick joystickRef={joystickRef} />
        )}
      </div>
      <p>
  {renderStats
    ? `FPS: ${renderStats.fps.toFixed(1)} | Frame time: ${renderStats.frameTimeMs.toFixed(1)} ms | Draw calls: ${renderStats.drawCalls} | Tam giác: ${renderStats.triangles}`
    : 'Đang đo hiệu năng…'}
      </p>
      <details
    style={{
        marginTop: 12,
        paddingBottom: 100,
    }}
>
    <summary
        style={{
            cursor: 'pointer',
            fontWeight: 600,
            marginBottom: 12,
        }}
    >
        Công cụ kiểm thử 3D
    </summary>
      <div style={{ marginBottom: 12}}>
        <h4>Kiểm thử trạm Pc-01</h4>
        <div>
          <label>
            Chon Ban GLB:{" "}
            <input
            type ="file"
            accept=".glb"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];

              if(file) {
                setDeskUrl(URL.createObjectURL(file));
              }
            }}
            />
          </label>
        </div>
        <div>
          <label>
            Chon Ghe GLB:{" "}
            <input
            type ="file"
            accept=".glb"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];

              if(file) {
                setChairUrl(URL.createObjectURL(file));
              }
            }}
            />
          </label>
        </div>
      </div>
      <div style = {{ marginBottom: 8 }}>
        <label>
          <input
            type="checkbox"
            checked={isFurniture}
            onChange={(event) => {
              setIsFurniture(event.currentTarget.checked);
              setAvatarUrl(null);
            }}
          />
          {" "} Chế độ xem trước nội thất
        </label>
      </div>
      <label>
        {isFurniture ? 'Chọn nội thất GLB' : 'Chọn avatar GLB'}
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
      </details>
    </section>

  );
}
