import { ComponentProps } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { ImageAnnotator } from "../components/ImageAnnotator";
import { Annotation } from "../types/Annotation";
import { FalsePositive } from "../types/FalsePositive";

type AnnotatorProps = ComponentProps<typeof ImageAnnotator>;

// jsdom does no layout: naturalWidth/naturalHeight and clientWidth/clientHeight
// are all 0, and resize() divides by the natural size. With these values
// resize() lays the image out at exactly 1000x750 (it subtracts 5 from the
// editor size), so a normalised coordinate of 0.1 is 100px across.
export const IMAGE_SIZE = { width: 1000, height: 750 };

export function stubLayout() {
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    IMAGE_SIZE.width,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(
    IMAGE_SIZE.height,
  );
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(
    IMAGE_SIZE.width + 5,
  );
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(
    IMAGE_SIZE.height + 5,
  );
}

export const LABELS = ["person", "car", "dog"];

export function annotation(
  id: string,
  label: string | undefined,
  size: number,
  extra: Partial<Annotation> = {},
): Annotation {
  // Boxes are sorted by area (largest first) when the image loads, so the
  // size decides the Tab order.
  return { id, x: 0.05, y: 0.05, w: size, h: size, label, ...extra };
}

export function falsePositive(
  id: string,
  label: string,
  size: number,
): FalsePositive {
  return { id, x: 0.6, y: 0.6, w: size, h: size, label };
}

/**
 * Renders the annotator with every required prop. Fixtures are passed in
 * fresh by each test: ImageAnnotator sorts `falsePositives` in place.
 */
export function renderAnnotator(overrides: Partial<AnnotatorProps> = {}) {
  stubLayout();
  const props: AnnotatorProps = {
    imageUrl: "image.jpg",
    labels: [...LABELS],
    verifiedLabels: [],
    annotations: [],
    suggestions: [],
    falsePositives: [],
    save: vi.fn(),
    delete: vi.fn(),
    back: vi.fn(),
    nextImage: vi.fn(),
    userAnnotationCount: 1,
    ...overrides,
  };
  const user = userEvent.setup();
  const result = render(<ImageAnnotator {...props} />);
  const image = screen.getByRole("img", { name: "annotate" });
  const editor = screen.getByTestId("image-annotator");

  return {
    ...result,
    props,
    user,
    image,
    editor,
    loadImage: () => {
      fireEvent.load(image);
    },
    /**
     * Shortcuts are handled by onKeyDown on the editor div, so focus it
     * before typing. Keys use user-event syntax, e.g. "{Tab}" or
     * "{Shift>}s{/Shift}".
     */
    press: async (keys: string) => {
      act(() => {
        editor.focus();
      });
      await user.keyboard(keys);
    },
  };
}

/** `?` is Shift+/ on a US keyboard; the component checks the code "Slash". */
export const HELP_KEY = "{Shift>}[Slash]{/Shift}";

export function allBoxes() {
  return screen.queryAllByTestId("bounding-box");
}

/** The box whose label tag reads `label` (labels are unique in each test). */
export function boxLabelled(label: string) {
  const box = screen
    .getByText(label, { selector: "mark" })
    .closest<HTMLElement>('[data-testid="bounding-box"]');
  if (!box) {
    throw new Error(`no bounding box labelled ${label}`);
  }
  return box;
}

export function boxLabels() {
  return allBoxes().map((b) => b.querySelector("mark")?.textContent ?? null);
}

/** A box is selected when its delete/edit controls are visible. */
export function isSelected(box: HTMLElement) {
  const controls = within(box).getByTestId("bounding-box-delete").parentElement;
  return controls?.style.visibility === "visible";
}

export function selectedLabels() {
  return allBoxes()
    .filter(isSelected)
    .map((b) => b.querySelector("mark")?.textContent ?? null);
}

/** `f` hides unselected boxes by putting them behind the image (z-index -1). */
export function zIndexOf(box: HTMLElement) {
  return box.style.zIndex;
}

export function isCreateMode() {
  const lines = screen.getByTestId("crosshairs").children;
  return Array.from(lines).every(
    (l) => (l as HTMLElement).style.visibility === "visible",
  );
}

/**
 * Collects errors React reports from event handlers (they are reported on
 * window, not thrown to the caller) so a test can assert on them.
 */
export function captureWindowErrors() {
  const errors: string[] = [];
  const handler = (e: ErrorEvent) => {
    errors.push(String(e.error));
    e.preventDefault();
  };
  window.addEventListener("error", handler);
  return {
    errors,
    stop: () => {
      window.removeEventListener("error", handler);
    },
  };
}
