import { ComponentProps } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { describe, expect, it, vi } from "vitest";

import { BoundingBox, BoundingBoxType } from "./BoundingBox";

type Props = ComponentProps<typeof BoundingBox>;

function renderBox(overrides: Partial<Props> = {}) {
  const props: Props = {
    type: BoundingBoxType.truePositive,
    selected: false,
    zIndex: 0,
    x: 10,
    y: 20,
    w: 100,
    h: 50,
    label: "person",
    onMouseDown: vi.fn(),
    onClickDelete: vi.fn(),
    onClickEdit: vi.fn(),
    ...overrides,
  };
  // BoundingBox follows the zoom scale, so it needs the zoom context
  const { unmount } = render(
    <TransformWrapper>
      <TransformComponent>
        <div>
          <BoundingBox {...props} />
        </div>
      </TransformComponent>
    </TransformWrapper>,
  );
  const box = screen.getByTestId("bounding-box");
  return { props, box, unmount, user: userEvent.setup() };
}

const controlsOf = (box: HTMLElement) =>
  within(box).getByTestId("bounding-box-delete").parentElement as HTMLElement;

describe("BoundingBox", () => {
  it("shows its label and size", () => {
    const { box } = renderBox();
    expect(within(box).getByText("person", { selector: "mark" })).toBeVisible();
    // Position is not checked here: react-rnd corrects it by the box's offset
    // from its parent, measured with getBoundingClientRect, which is all zeros
    // in jsdom. The browser tests check positions.
    expect(box).toHaveStyle({ width: "100px", height: "50px" });
  });

  it.each([
    ["true positive", false, "#ffffff", BoundingBoxType.truePositive],
    ["true positive", true, "#84cc16", BoundingBoxType.truePositive],
    ["suggestion", false, "#3dd8ff", BoundingBoxType.suggestion],
    ["suggestion", true, "#84cc16", BoundingBoxType.suggestion],
    ["false positive", false, "#c95d55", BoundingBoxType.falsePositive],
    ["false positive", true, "#cc2216", BoundingBoxType.falsePositive],
  ])("colours a %s (selected: %s) %s", (_name, selected, color, type) => {
    const { box } = renderBox({ type, selected });
    expect(box).toHaveStyle({ borderColor: color });
    expect(within(box).getByText("person")).toHaveStyle({
      backgroundColor: color,
    });
  });

  it.each([
    [false, "#ad9e3d"],
    [true, "#fae352"],
  ])("colours a difficult box (selected: %s) %s, whatever its type", (selected, color) => {
    for (const type of [
      BoundingBoxType.truePositive,
      BoundingBoxType.suggestion,
      BoundingBoxType.falsePositive,
    ]) {
      const { box, unmount } = renderBox({ type, selected, difficult: true });
      expect(box).toHaveStyle({ borderColor: color });
      unmount();
    }
  });

  it("strikes through a false positive's label only", () => {
    renderBox({ type: BoundingBoxType.falsePositive });
    expect(screen.getByText("person")).toHaveClass("line-through");
  });

  it.each([
    ["true positive", BoundingBoxType.truePositive],
    ["suggestion", BoundingBoxType.suggestion],
  ])(
    "does not strike through a %s label",
    (_name, type) => {
      renderBox({ type });
      expect(screen.getByText("person")).not.toHaveClass("line-through");
    },
  );

  it("shows its delete and edit controls only when selected", () => {
    const { box } = renderBox({ selected: false });
    expect(controlsOf(box)).not.toBeVisible();
  });

  it("is draggable with delete and edit controls when editable", () => {
    const { box } = renderBox({ selected: true });
    expect(controlsOf(box)).toBeVisible();
    expect(within(box).getByTestId("bounding-box-edit")).toBeVisible();
    expect(box).toHaveStyle({ cursor: "move" });
  });

  it("is a fixed box with only a delete control when it is a false positive", () => {
    const { box } = renderBox({
      selected: true,
      type: BoundingBoxType.falsePositive,
    });
    expect(within(box).getByTestId("bounding-box-delete")).toBeVisible();
    expect(
      within(box).queryByTestId("bounding-box-edit"),
    ).not.toBeInTheDocument();
    expect(box).toHaveStyle({ cursor: "auto" });
  });

  it("uses the given z-index", () => {
    const { box } = renderBox({ zIndex: -1 });
    expect(box).toHaveStyle({ zIndex: "-1" });
  });

  it("calls onMouseDown when pressed, which is how it gets selected", () => {
    const { box, props } = renderBox();
    fireEvent.mouseDown(box);
    expect(props.onMouseDown).toHaveBeenCalledTimes(1);
  });

  it("calls onClickDelete and onClickEdit from its controls", async () => {
    const { box, props, user } = renderBox({ selected: true });

    await user.click(within(box).getByTestId("bounding-box-delete"));
    expect(props.onClickDelete).toHaveBeenCalledTimes(1);
    expect(props.onClickEdit).not.toHaveBeenCalled();

    await user.click(within(box).getByTestId("bounding-box-edit"));
    expect(props.onClickEdit).toHaveBeenCalledTimes(1);
  });
});
