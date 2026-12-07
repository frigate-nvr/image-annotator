import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  HELP_KEY,
  LABELS,
  allBoxes,
  annotation,
  boxLabelled,
  boxLabels,
  captureWindowErrors,
  falsePositive,
  isCreateMode,
  isSelected,
  renderAnnotator,
  selectedLabels,
  zIndexOf,
} from "../testing/annotator";

// Behaviour of ImageAnnotator as published in 1.0.14. These tests describe
// what the component does today, including its quirks; see
// docs/tailwind-4.md. Anything that depends on pixel positions (drawing,
// dragging, zoom) is covered by the browser tests instead.

const VERIFY_TITLE = "Are all of the objects in this image labeled?";
const DELETE_IMAGE_TITLE = "Are you sure you want to delete this image?";
const DELETE_FP_TITLE =
  "Are you sure you want to delete this reported false positive?";

describe("saving", () => {
  it("saves the boxes, every suggestion id, and all labels as verified when Space is pressed after the image loads", async () => {
    const person = annotation("a-person", "person", 0.4);
    const car = annotation("a-car", "car", 0.2);
    const dog = annotation("s-dog", "dog", 0.3, { suggestion: true });
    const { press, loadImage, props } = renderAnnotator({
      annotations: [car, person],
      suggestions: [dog],
      falsePositives: [falsePositive("fp-cat", "cat", 0.1)],
    });
    loadImage();

    await press(" ");

    expect(props.save).toHaveBeenCalledTimes(1);
    // Annotations and suggestions are merged and sorted largest first when
    // the image loads; a false positive is still present, so it is not
    // reported as deleted.
    expect(props.save).toHaveBeenCalledWith(
      [person, dog, car],
      ["s-dog"],
      false,
      LABELS,
    );
  });

  it("reports deleteFalsePositive as true when there are no false-positive boxes", async () => {
    const { press, loadImage, props } = renderAnnotator({
      annotations: [annotation("a-car", "car", 0.2)],
    });
    loadImage();

    await press(" ");

    expect(props.save).toHaveBeenCalledWith(
      [annotation("a-car", "car", 0.2)],
      [],
      true,
      LABELS,
    );
  });

  it("saves with no labels verified from the Save button", async () => {
    const { user, loadImage, props } = renderAnnotator({
      annotations: [annotation("a-car", "car", 0.2)],
    });
    loadImage();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(props.save).toHaveBeenCalledTimes(1);
    expect(props.save).toHaveBeenCalledWith(
      [annotation("a-car", "car", 0.2)],
      [],
      true,
      [],
    );
  });

  it("does nothing on Space before the image loads, and disables both save buttons", async () => {
    const { press, user, props } = renderAnnotator({
      annotations: [annotation("a-car", "car", 0.2)],
    });

    // Boxes are only copied into state once the image has loaded.
    expect(allBoxes()).toHaveLength(0);

    await press(" ");
    expect(props.save).not.toHaveBeenCalled();

    for (const name of ["Verify & Save", "Save"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("title", "Waiting for the image to load");
      await user.click(button);
    }
    expect(props.save).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("enables the save buttons once the image loads", () => {
    const { loadImage } = renderAnnotator();
    loadImage();

    for (const name of ["Verify & Save", "Save"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute("title");
    }
  });

  describe("a box without a label (c8c6d73)", () => {
    it("is not saved; the label dialog opens with that box selected instead", async () => {
      const { press, loadImage, props } = renderAnnotator({
        annotations: [
          annotation("a-car", "car", 0.4),
          annotation("a-unlabeled", undefined, 0.2),
        ],
      });
      loadImage();

      await press(" ");

      expect(props.save).not.toHaveBeenCalled();
      expect(
        await screen.findByRole("dialog", { name: "Annotate" }),
      ).toBeInTheDocument();
      // the unlabeled box has an empty label tag
      expect(selectedLabels()).toEqual([""]);
      expect(isSelected(boxLabelled("car"))).toBe(false);
    });

    it("is saved once a label is chosen in the dialog", async () => {
      const { press, user, loadImage, props } = renderAnnotator({
        annotations: [
          annotation("a-car", "car", 0.4),
          annotation("a-unlabeled", undefined, 0.2),
        ],
      });
      loadImage();
      await press(" ");
      const dialog = await screen.findByRole("dialog", { name: "Annotate" });

      await user.selectOptions(within(dialog).getByRole("combobox"), "dog");
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      await press(" ");

      expect(props.save).toHaveBeenCalledTimes(1);
      expect(props.save).toHaveBeenCalledWith(
        [
          annotation("a-car", "car", 0.4),
          annotation("a-unlabeled", "dog", 0.2, { difficult: false }),
        ],
        [],
        true,
        LABELS,
      );
    });

    it("is removed when the dialog is cancelled", async () => {
      const { press, user, loadImage, props } = renderAnnotator({
        annotations: [
          annotation("a-car", "car", 0.4),
          annotation("a-unlabeled", undefined, 0.2),
        ],
      });
      loadImage();
      await press(" ");
      const dialog = await screen.findByRole("dialog", { name: "Annotate" });

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(boxLabels()).toEqual(["car"]);
      await press(" ");

      expect(props.save).toHaveBeenCalledWith(
        [annotation("a-car", "car", 0.4)],
        [],
        true,
        LABELS,
      );
    });

    it("is removed when the dialog is saved with no labels to choose from", async () => {
      const { press, user, loadImage, props } = renderAnnotator({
        labels: [],
        annotations: [
          annotation("a-car", "car", 0.4),
          annotation("a-unlabeled", undefined, 0.2),
        ],
      });
      loadImage();
      await press(" ");
      const dialog = await screen.findByRole("dialog", { name: "Annotate" });
      expect(within(dialog).queryAllByRole("option")).toHaveLength(0);

      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(boxLabels()).toEqual(["car"]);
      await press(" ");

      expect(props.save).toHaveBeenCalledWith(
        [annotation("a-car", "car", 0.4)],
        [],
        true,
        [],
      );
    });
  });

  it("never calls nextImage (out of scope in docs/tailwind-4.md)", async () => {
    const { press, loadImage, props } = renderAnnotator();
    loadImage();
    await press(" ");
    expect(props.save).toHaveBeenCalledTimes(1);
    expect(props.nextImage).not.toHaveBeenCalled();
  });
});

describe("keyboard", () => {
  const threeBoxes = () => [
    annotation("a-dog", "dog", 0.1),
    annotation("a-person", "person", 0.4),
    annotation("a-car", "car", 0.2),
  ];

  describe("Tab", () => {
    it("selects the next box, largest first, and wraps around", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: threeBoxes(),
      });
      loadImage();
      expect(selectedLabels()).toEqual([]);

      await press("{Tab}");
      expect(selectedLabels()).toEqual(["person"]);
      await press("{Tab}");
      expect(selectedLabels()).toEqual(["car"]);
      await press("{Tab}");
      expect(selectedLabels()).toEqual(["dog"]);
      await press("{Tab}");
      expect(selectedLabels()).toEqual(["person"]);
    });

    it("never selects a false positive", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
        falsePositives: [falsePositive("fp-cat", "cat", 0.5)],
      });
      loadImage();

      await press("{Tab}");
      expect(selectedLabels()).toEqual(["car"]);
      await press("{Tab}");
      expect(selectedLabels()).toEqual(["car"]);
    });

    it("throws when there are no boxes", async () => {
      // BUG (1.0.14): nextBox() reads bboxes[0].id with no boxes, so Tab throws
      // a TypeError from the key handler, before e.preventDefault(). In a
      // browser the Tab then also moves focus out of the editor. Described as
      // it is today; to be fixed in its own pull request.
      const { press, loadImage } = renderAnnotator();
      loadImage();
      const captured = captureWindowErrors();

      await press("{Tab}");
      captured.stop();

      expect(captured.errors).toContain(
        "TypeError: Cannot read properties of undefined (reading 'id')",
      );
      expect(allBoxes()).toHaveLength(0);
    });
  });

  describe("s", () => {
    it("cycles the selected box's label forwards, and backwards with Shift", async () => {
      const { press, loadImage, props } = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
      });
      loadImage();
      await press("{Tab}");

      await press("s");
      expect(boxLabels()).toEqual(["dog"]);
      await press("s");
      expect(boxLabels()).toEqual(["person"]);
      await press("{Shift>}s{/Shift}");
      expect(boxLabels()).toEqual(["dog"]);
      await press("{Shift>}s{/Shift}");
      expect(boxLabels()).toEqual(["car"]);
      await press("{Shift>}s{/Shift}");
      expect(boxLabels()).toEqual(["person"]);

      await press(" ");
      expect(props.save).toHaveBeenCalledWith(
        [annotation("a-car", "person", 0.2)],
        [],
        true,
        LABELS,
      );
    });

    it("starts from the first label when the box's label is not in the list (c8c6d73)", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: [annotation("a-bird", "bird", 0.2)],
      });
      loadImage();
      await press("{Tab}");

      await press("s");
      expect(boxLabels()).toEqual(["person"]);
    });

    it("starts from the last label with Shift when the box's label is not in the list (c8c6d73)", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: [annotation("a-bird", "bird", 0.2)],
      });
      loadImage();
      await press("{Tab}");

      await press("{Shift>}s{/Shift}");
      expect(boxLabels()).toEqual(["dog"]);
    });

    it("does nothing when there are no labels (c8c6d73)", async () => {
      const { press, loadImage } = renderAnnotator({
        labels: [],
        annotations: [annotation("a-bird", "bird", 0.2)],
      });
      loadImage();
      await press("{Tab}");

      await press("s");
      await press("{Shift>}s{/Shift}");
      expect(boxLabels()).toEqual(["bird"]);
    });

    it("does nothing when no box is selected", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
      });
      loadImage();

      await press("s");
      expect(boxLabels()).toEqual(["car"]);
    });
  });

  it("d toggles difficult on the selected box", async () => {
    const { press, loadImage, props } = renderAnnotator({
      annotations: [annotation("a-car", "car", 0.2)],
    });
    loadImage();
    await press("{Tab}");
    // selected, not difficult
    expect(boxLabelled("car")).toHaveStyle({ borderColor: "#84cc16" });

    await press("d");
    // selected and difficult
    expect(boxLabelled("car")).toHaveStyle({ borderColor: "#fae352" });
    await press(" ");
    expect(props.save).toHaveBeenLastCalledWith(
      [annotation("a-car", "car", 0.2, { difficult: true })],
      [],
      true,
      LABELS,
    );

    await press("d");
    expect(boxLabelled("car")).toHaveStyle({ borderColor: "#84cc16" });
    await press(" ");
    expect(props.save).toHaveBeenLastCalledWith(
      [annotation("a-car", "car", 0.2, { difficult: false })],
      [],
      true,
      LABELS,
    );
  });

  it("d does nothing when no box is selected", async () => {
    const { press, loadImage, props } = renderAnnotator({
      annotations: [annotation("a-car", "car", 0.2)],
    });
    loadImage();

    await press("d");
    await press(" ");
    expect(props.save).toHaveBeenCalledWith(
      [annotation("a-car", "car", 0.2)],
      [],
      true,
      LABELS,
    );
  });

  it("Delete removes the selected box and clears the selection", async () => {
    const { press, loadImage, props } = renderAnnotator({
      annotations: threeBoxes(),
    });
    loadImage();
    await press("{Tab}{Tab}");
    expect(selectedLabels()).toEqual(["car"]);

    await press("{Delete}");
    expect(boxLabels()).toEqual(["person", "dog"]);
    expect(selectedLabels()).toEqual([]);

    // with nothing selected, Delete does nothing
    await press("{Delete}");
    expect(boxLabels()).toEqual(["person", "dog"]);

    await press(" ");
    expect(props.save).toHaveBeenCalledWith(
      [annotation("a-person", "person", 0.4), annotation("a-dog", "dog", 0.1)],
      [],
      true,
      LABELS,
    );
  });

  it("f hides unselected boxes behind the image, and shows them again", async () => {
    const { press, loadImage } = renderAnnotator({
      annotations: threeBoxes(),
      falsePositives: [falsePositive("fp-cat", "cat", 0.05)],
    });
    loadImage();
    await press("{Tab}");
    const zIndexes = () =>
      Object.fromEntries(
        ["person", "car", "dog", "cat"].map((l) => [
          l,
          zIndexOf(boxLabelled(l)),
        ]),
      );
    expect(zIndexes()).toEqual({ person: "1", car: "0", dog: "0", cat: "0" });

    await press("f");
    expect(zIndexes()).toEqual({ person: "1", car: "-1", dog: "-1", cat: "-1" });

    await press("f");
    expect(zIndexes()).toEqual({ person: "1", car: "0", dog: "0", cat: "0" });
  });

  describe("w", () => {
    it("toggles create mode and deselects", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
      });
      loadImage();
      await press("{Tab}");
      expect(isCreateMode()).toBe(false);

      await press("w");
      expect(isCreateMode()).toBe(true);
      expect(selectedLabels()).toEqual([]);

      await press("w");
      expect(isCreateMode()).toBe(false);
    });

    it("the Add button toggles create mode too", async () => {
      const { user, loadImage } = renderAnnotator();
      loadImage();
      const add = screen.getByRole("button", { name: "Add (w)" });
      expect(add).toBeEnabled();
      expect(add).not.toHaveAttribute("title");

      await user.click(add);
      expect(isCreateMode()).toBe(true);
      await user.click(add);
      expect(isCreateMode()).toBe(false);
    });

    it("does nothing with no labels, and the Add button is disabled with a reason (c8c6d73)", async () => {
      const { press, user, loadImage } = renderAnnotator({ labels: [] });
      loadImage();

      await press("w");
      expect(isCreateMode()).toBe(false);

      const add = screen.getByRole("button", { name: "Add (w)" });
      expect(add).toBeDisabled();
      expect(add).toHaveAttribute(
        "title",
        "Add labels to this camera before annotating",
      );
      await user.click(add);
      expect(isCreateMode()).toBe(false);
    });
  });

  describe("Esc", () => {
    it("leaves create mode", async () => {
      const { press, loadImage } = renderAnnotator();
      loadImage();
      await press("w");
      expect(isCreateMode()).toBe(true);

      await press("{Escape}");
      expect(isCreateMode()).toBe(false);
    });

    it("otherwise deselects", async () => {
      const { press, loadImage } = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
      });
      loadImage();
      await press("{Tab}");
      expect(selectedLabels()).toEqual(["car"]);

      await press("{Escape}");
      expect(selectedLabels()).toEqual([]);
      expect(boxLabels()).toEqual(["car"]);
    });
  });

  describe("? (Shift+/)", () => {
    const SHORTCUTS: [string, string][] = [
      ["Shortcut help", "?"],
      ["Add Box", "w"],
      ["Mark Difficult", "d"],
      ["Cycle Label", "s"],
      ["Previous Label", "Shift + s"],
      ["Select Next Box", "Tab"],
      ["Delete Box", "Del"],
      ["Deselect/Cancel", "Esc"],
      ["Move Box", "← ↑ → ↓"],
      ["Resize Box", "Shift + ← ↑ → ↓"],
      ["Toggle Unselected Boxes", "f"],
      ["Verify and Save", "Spacebar"],
    ];

    it("opens Keyboard shortcuts, listing every shortcut", async () => {
      const { press, loadImage } = renderAnnotator();
      loadImage();

      await press(HELP_KEY);

      const dialog = await screen.findByRole("dialog", {
        name: "Keyboard shortcuts",
      });
      const listed = SHORTCUTS.map(([action]) => {
        const row = within(dialog).getByText(action, { exact: true });
        return [action, row.nextElementSibling?.textContent];
      });
      expect(listed).toEqual(SHORTCUTS);
    });

    it("the ? button opens it too, and Close closes it", async () => {
      const { user, loadImage } = renderAnnotator();
      loadImage();

      await user.click(screen.getByRole("button", { name: "?" }));
      const dialog = await screen.findByRole("dialog", {
        name: "Keyboard shortcuts",
      });

      await user.click(within(dialog).getByRole("button", { name: "Close" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });
});

describe("mouse selection", () => {
  it("pressing on a box selects it, and pressing on the image deselects", () => {
    const { loadImage, image } = renderAnnotator({
      annotations: [
        annotation("a-person", "person", 0.4),
        annotation("a-car", "car", 0.2),
      ],
    });
    loadImage();

    fireEvent.mouseDown(boxLabelled("car"));
    expect(selectedLabels()).toEqual(["car"]);

    fireEvent.mouseDown(image);
    expect(selectedLabels()).toEqual([]);
  });

  it("selecting a box makes its label the one s cycles from", async () => {
    const { press, loadImage } = renderAnnotator({
      annotations: [
        annotation("a-person", "person", 0.4),
        annotation("a-car", "car", 0.2),
      ],
    });
    loadImage();

    fireEvent.mouseDown(boxLabelled("car"));
    await press("s");
    expect(boxLabels()).toEqual(["person", "dog"]);
  });
});

describe("initially selected label", () => {
  // Observed through the label dialog that opens when saving a box with no
  // label: it shows the currently selected label.
  async function initialLabel(labels: string[], verifiedLabels?: string[]) {
    const { press, loadImage } = renderAnnotator({
      labels,
      // verifiedLabels is typed as required, but the component tolerates it
      // being missing
      verifiedLabels: verifiedLabels as string[],
      annotations: [annotation("a-unlabeled", undefined, 0.2)],
    });
    loadImage();
    await press(" ");
    const dialog = await screen.findByRole("dialog", { name: "Annotate" });
    return (within(dialog).getByRole("combobox") as HTMLSelectElement).value;
  }

  it("is the first label not in verifiedLabels", async () => {
    expect(await initialLabel(LABELS, ["person"])).toBe("car");
  });

  it("skips every verified label in list order", async () => {
    expect(await initialLabel(LABELS, ["car", "person"])).toBe("dog");
  });

  it("is the first label when every label is verified", async () => {
    expect(await initialLabel(LABELS, ["dog", "car", "person"])).toBe(
      "person",
    );
  });

  it("is the first label when nothing is verified", async () => {
    expect(await initialLabel(LABELS, [])).toBe("person");
  });

  it("is the first label when verifiedLabels is missing", async () => {
    expect(await initialLabel(LABELS, undefined)).toBe("person");
  });
});

describe("dialogs", () => {
  describe("verify", () => {
    it("lists the labels and saves with every label verified", async () => {
      const { user, loadImage, props } = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
        suggestions: [annotation("s-dog", "dog", 0.1, { suggestion: true })],
      });
      loadImage();

      await user.click(screen.getByRole("button", { name: "Verify & Save" }));
      const dialog = await screen.findByRole("dialog", { name: VERIFY_TITLE });
      for (const label of LABELS) {
        expect(within(dialog).getByText(label)).toBeInTheDocument();
      }
      await user.click(
        within(dialog).getByRole("button", {
          name: "Yes, all objects are labeled",
        }),
      );

      expect(props.save).toHaveBeenCalledTimes(1);
      expect(props.save).toHaveBeenCalledWith(
        [
          annotation("a-car", "car", 0.2),
          annotation("s-dog", "dog", 0.1, { suggestion: true }),
        ],
        ["s-dog"],
        true,
        LABELS,
      );
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("Cancel closes it without saving", async () => {
      const { user, loadImage, props } = renderAnnotator();
      loadImage();

      await user.click(screen.getByRole("button", { name: "Verify & Save" }));
      const dialog = await screen.findByRole("dialog", { name: VERIFY_TITLE });
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(props.save).not.toHaveBeenCalled();
    });
  });

  describe("delete image", () => {
    it("calls delete once confirmed", async () => {
      const { user, loadImage, props } = renderAnnotator();
      loadImage();

      await user.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = await screen.findByRole("dialog", {
        name: DELETE_IMAGE_TITLE,
      });
      expect(within(dialog).getByText("This cannot be undone.")).toBeVisible();
      await user.click(
        within(dialog).getByRole("button", { name: "Yes, permanently delete" }),
      );

      expect(props.delete).toHaveBeenCalledTimes(1);
      expect(props.save).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("can be asked for before the image loads", async () => {
      const { user } = renderAnnotator();

      await user.click(screen.getByRole("button", { name: "Delete" }));
      expect(
        await screen.findByRole("dialog", { name: DELETE_IMAGE_TITLE }),
      ).toBeInTheDocument();
    });

    it("Cancel closes it without deleting", async () => {
      const { user, loadImage, props } = renderAnnotator();
      loadImage();

      await user.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = await screen.findByRole("dialog", {
        name: DELETE_IMAGE_TITLE,
      });
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(props.delete).not.toHaveBeenCalled();
    });
  });

  describe("delete false positive", () => {
    async function openDeleteFalsePositive() {
      const rendered = renderAnnotator({
        annotations: [annotation("a-car", "car", 0.2)],
        falsePositives: [falsePositive("fp-dog", "dog", 0.1)],
      });
      rendered.loadImage();
      const fp = boxLabelled("dog");
      fireEvent.mouseDown(fp);
      expect(selectedLabels()).toEqual(["dog"]);
      // the false positive has a delete control but no edit control
      expect(
        within(fp).queryByTestId("bounding-box-edit"),
      ).not.toBeInTheDocument();
      await rendered.user.click(within(fp).getByTestId("bounding-box-delete"));
      const dialog = await screen.findByRole("dialog", {
        name: DELETE_FP_TITLE,
      });
      return { ...rendered, dialog };
    }

    it("asks first, then the save reports deleteFalsePositive", async () => {
      const { user, press, dialog, props } = await openDeleteFalsePositive();
      // nothing is removed until confirmed
      expect(boxLabels()).toEqual(["dog", "car"]);

      await user.click(
        within(dialog).getByRole("button", {
          name: "Do not teach my model that this is not a dog",
        }),
      );
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(boxLabels()).toEqual(["car"]);
      expect(selectedLabels()).toEqual([]);

      await press(" ");
      expect(props.save).toHaveBeenCalledWith(
        [annotation("a-car", "car", 0.2)],
        [],
        true,
        LABELS,
      );
    });

    it("Cancel keeps the false positive", async () => {
      const { user, press, dialog, props } = await openDeleteFalsePositive();

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(boxLabels()).toEqual(["dog", "car"]);

      await press(" ");
      expect(props.save).toHaveBeenCalledWith(
        [annotation("a-car", "car", 0.2)],
        [],
        false,
        LABELS,
      );
    });
  });

  describe("label (Annotate)", () => {
    async function openLabelDialog() {
      const rendered = renderAnnotator({
        annotations: [
          annotation("a-person", "person", 0.4),
          annotation("a-car", "car", 0.2),
        ],
      });
      rendered.loadImage();
      await rendered.press("{Tab}{Tab}");
      expect(selectedLabels()).toEqual(["car"]);
      await rendered.user.click(
        within(boxLabelled("car")).getByTestId("bounding-box-edit"),
      );
      const dialog = await screen.findByRole("dialog", { name: "Annotate" });
      return { ...rendered, dialog };
    }

    it("opens from a box's edit control showing its label, and saves a new label and difficult", async () => {
      const { user, press, dialog, props } = await openLabelDialog();
      const select = within(dialog).getByRole("combobox") as HTMLSelectElement;
      const difficult = within(dialog).getByRole("checkbox", {
        name: "Difficult?",
      });
      expect(select.value).toBe("car");
      expect(
        within(select)
          .getAllByRole("option")
          .map((o) => o.textContent),
      ).toEqual(LABELS);
      expect(difficult).not.toBeChecked();

      await user.selectOptions(select, "dog");
      await user.click(difficult);
      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(boxLabels()).toEqual(["person", "dog"]);
      await press(" ");
      expect(props.save).toHaveBeenCalledWith(
        [
          annotation("a-person", "person", 0.4),
          annotation("a-car", "dog", 0.2, { difficult: true }),
        ],
        [],
        true,
        LABELS,
      );
    });

    it("Cancel keeps the box as it was", async () => {
      const { user, press, dialog, props } = await openLabelDialog();

      await user.selectOptions(within(dialog).getByRole("combobox"), "dog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      expect(boxLabels()).toEqual(["person", "car"]);
      await press(" ");
      expect(props.save).toHaveBeenCalledWith(
        [annotation("a-person", "person", 0.4), annotation("a-car", "car", 0.2)],
        [],
        true,
        LABELS,
      );
    });

    it("shows a Manage Label Options link only when manageLabelUrl is set", async () => {
      const { dialog } = await openLabelDialog();
      expect(
        within(dialog).queryByRole("link", { name: "Manage Label Options" }),
      ).not.toBeInTheDocument();
    });

    it("links to manageLabelUrl in a new tab", async () => {
      const { press, loadImage } = renderAnnotator({
        manageLabelUrl: "https://example.com/labels",
        annotations: [annotation("a-unlabeled", undefined, 0.2)],
      });
      loadImage();
      await press(" ");
      const dialog = await screen.findByRole("dialog", { name: "Annotate" });

      const link = within(dialog).getByRole("link", {
        name: "Manage Label Options",
      });
      expect(link).toHaveAttribute("href", "https://example.com/labels");
      expect(link).toHaveAttribute("target", "_blank");
    });
  });

  describe("Esc", () => {
    it.each([
      ["Keyboard shortcuts", "?"],
      [VERIFY_TITLE, "Verify & Save"],
      [DELETE_IMAGE_TITLE, "Delete"],
    ])("closes %s without acting", async (title, button) => {
      const { user, loadImage, props } = renderAnnotator();
      loadImage();

      await user.click(screen.getByRole("button", { name: button }));
      await screen.findByRole("dialog", { name: title });
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
      expect(props.save).not.toHaveBeenCalled();
      expect(props.delete).not.toHaveBeenCalled();
    });
  });
});

describe("toolbar", () => {
  it("Back calls back", async () => {
    const { user, props } = renderAnnotator();

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(props.back).toHaveBeenCalledTimes(1);
    expect(props.save).not.toHaveBeenCalled();
  });

  it("has zoom buttons with accessible names", () => {
    renderAnnotator();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeEnabled();
  });
});
