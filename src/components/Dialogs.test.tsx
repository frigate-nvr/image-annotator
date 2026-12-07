import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { InfoDialog } from "./InfoDialog";
import { LabelDialog } from "./LabelDialog";
import { VerifyDialog } from "./VerifyDialog";

function dialogPanel(dialog: HTMLElement) {
  // the panel is the padded box holding the title, in front of the backdrop
  return within(dialog).getByRole("heading").closest("div.p-6");
}

describe("InfoDialog", () => {
  const renderInfo = (show: boolean) => {
    const handleClose = vi.fn();
    render(
      <InfoDialog
        title="Info title"
        description="Info description"
        show={show}
        handleClose={handleClose}
      >
        <p>Info content</p>
      </InfoDialog>,
    );
    return { handleClose, user: userEvent.setup() };
  };

  it("renders nothing when show is false", () => {
    renderInfo(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Info title")).not.toBeInTheDocument();
    expect(screen.queryByText("Info content")).not.toBeInTheDocument();
  });

  it("renders its title, description, content and Close button when show is true", async () => {
    renderInfo(true);
    const dialog = await screen.findByRole("dialog", { name: "Info title" });
    expect(
      within(dialog).getByRole("heading", { name: "Info title" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Info description")).toBeInTheDocument();
    expect(within(dialog).getByText("Info content")).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Close"]);
  });

  it("calls handleClose from Close and from Esc", async () => {
    const { handleClose, user } = renderInfo(true);
    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(handleClose).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(handleClose).toHaveBeenCalledTimes(2);
    });
  });
});

describe("LabelDialog", () => {
  const renderLabel = (show: boolean) => {
    const handleCancel = vi.fn();
    const onButton = vi.fn();
    render(
      <LabelDialog
        title="Label title"
        show={show}
        cancelText="Never mind"
        handleCancel={handleCancel}
        button={
          <button type="button" onClick={onButton}>
            Apply
          </button>
        }
      >
        <p>Label content</p>
      </LabelDialog>,
    );
    return { handleCancel, onButton, user: userEvent.setup() };
  };

  it("renders nothing when show is false", () => {
    renderLabel(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Label title")).not.toBeInTheDocument();
  });

  it("renders its title, content, the given button and then the cancel button", async () => {
    renderLabel(true);
    const dialog = await screen.findByRole("dialog", { name: "Label title" });
    expect(within(dialog).getByText("Label content")).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Apply", "Never mind"]);
  });

  it("calls the button's handler, and handleCancel from cancel and Esc", async () => {
    const { handleCancel, onButton, user } = renderLabel(true);
    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(onButton).toHaveBeenCalledTimes(1);
    expect(handleCancel).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Never mind" }));
    expect(handleCancel).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(handleCancel).toHaveBeenCalledTimes(2);
    });
  });
});

describe("VerifyDialog", () => {
  const renderVerify = (show: boolean, maxWidthClass?: string) => {
    const handleCancel = vi.fn();
    const onButton = vi.fn();
    render(
      <VerifyDialog
        title="Verify title"
        description="Verify description"
        show={show}
        cancelText="Go back"
        handleCancel={handleCancel}
        maxWidthClass={maxWidthClass}
        button={
          <button type="button" onClick={onButton}>
            Confirm
          </button>
        }
      >
        <p>Verify content</p>
      </VerifyDialog>,
    );
    return { handleCancel, onButton, user: userEvent.setup() };
  };

  it("renders nothing when show is false", () => {
    renderVerify(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Verify title")).not.toBeInTheDocument();
  });

  it("renders its title, description, content, the cancel button and then the given button", async () => {
    renderVerify(true);
    const dialog = await screen.findByRole("dialog", { name: "Verify title" });
    expect(within(dialog).getByText("Verify description")).toBeInTheDocument();
    expect(within(dialog).getByText("Verify content")).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Go back", "Confirm"]);
  });

  it("calls the button's handler, and handleCancel from cancel and Esc", async () => {
    const { handleCancel, onButton, user } = renderVerify(true);
    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(onButton).toHaveBeenCalledTimes(1);
    expect(handleCancel).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Go back" }));
    expect(handleCancel).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(handleCancel).toHaveBeenCalledTimes(2);
    });
  });

  it("uses max-w-md unless maxWidthClass is given", async () => {
    renderVerify(true);
    const dialog = await screen.findByRole("dialog");
    expect(dialogPanel(dialog)).toHaveClass("max-w-md");
  });

  it("uses maxWidthClass when given", async () => {
    renderVerify(true, "max-w-xl");
    const dialog = await screen.findByRole("dialog");
    const panel = dialogPanel(dialog);
    expect(panel).toHaveClass("max-w-xl");
    expect(panel).not.toHaveClass("max-w-md");
  });
});
