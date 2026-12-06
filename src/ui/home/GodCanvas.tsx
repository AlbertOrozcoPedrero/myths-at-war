// Only imported once Skia is ready (see loadSkia): on the web, importing Skia earlier breaks it.
import { Canvas, Group, Image, LinearGradient, Mask, Rect, useImage, vec } from '@shopify/react-native-skia';
import { CONFIG } from '../../config';
import type { HomeCard, Side } from './homeShow';

/**
 * One god of the main screen, drawn where its card says (see homeShow.ts: zoom, x from the screen's
 * outer edge, y from the top, flip; all in stage heights). This box is anchored at the screen's outer
 * edge. The god fades out toward the middle of the screen (blending into the god on the other side) and
 * toward the bottom; when its art starts below the top, its top edge fades in too.
 */
export default function GodCanvas({ art, width, height, side, card }: { art: number; width: number; height: number; side: Side; card: HomeCard }) {
  const image = useImage(art);
  if (!image) return null;
  const ih = height * card.zoom;
  const iw = ih * (image.width() / image.height());
  const x = side === 'left' ? card.x * height : width - card.x * height - iw;
  const y = card.y * height;
  const fade = height * CONFIG.ui.homeTopFade;
  // Toward the middle: opaque on the outer half, gone at the inner edge.
  const [from, to] = side === 'left' ? [vec(0, 0), vec(width, 0)] : [vec(width, 0), vec(0, 0)];
  return (
    <Canvas style={{ width, height }}>
      <Mask
        mode="alpha"
        mask={
          <Group>
            <Rect x={0} y={0} width={width} height={height}>
              <LinearGradient start={from} end={to} positions={[0, 0.45, 1]} colors={['#000', '#000', 'transparent']} />
            </Rect>
            <Rect x={0} y={0} width={width} height={height} blendMode="dstIn">
              <LinearGradient start={vec(0, 0)} end={vec(0, height)} positions={[0, 0.7, 1]} colors={['#000', '#000', 'transparent']} />
            </Rect>
            {y > 0 && (
              <Rect x={0} y={0} width={width} height={height} blendMode="dstIn">
                <LinearGradient start={vec(0, y)} end={vec(0, y + fade)} colors={['transparent', '#000']} />
              </Rect>
            )}
          </Group>
        }
      >
        <Group transform={card.flip ? [{ translateX: x + iw }, { translateY: y }, { scaleX: -1 }] : [{ translateX: x }, { translateY: y }]}>
          <Image image={image} x={0} y={0} width={iw} height={ih} fit="fill" />
        </Group>
      </Mask>
    </Canvas>
  );
}
