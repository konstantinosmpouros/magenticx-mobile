/** The plus: where files come from, what is kept, and what goes with the message. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

import { AttachSheet } from "@/features/attachments/components/AttachSheet";
import { MessageRow } from "@/features/chat/components/MessageRow";
import { startI18n } from "@/shared/i18n";
import { useDraftFiles } from "@/shared/attachments";
import { Dock } from "@/shared/ui/dock";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
}));

const MB = 1024 * 1024;
const file = (name: string, size = MB, image = false) => ({
  ...{ name, size, image },
  uri: `file:///${name}`,
});
const names = () => useDraftFiles.getState().files.map(({ name }) => name);

beforeAll(() => {
  startI18n();
});
beforeEach(() => {
  jest.useFakeTimers();
  useDraftFiles.getState().clear();
  usePanels.setState({ sheet: null });
});
afterEach(() => jest.useRealTimers());

async function choose(label: string) {
  await act(async () => usePanels.getState().openSheet("attach"));
  await render(<AttachSheet />);
  await fireEvent.press(screen.getByText(label));
  await act(async () => jest.advanceTimersByTimeAsync(600));
}

it("keeps the photos that were chosen", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///cache/a1.jpg", fileName: null, width: 1, height: 1 }],
  });
  await choose("Photos");
  expect(useDraftFiles.getState().files).toMatchObject([{ name: "a1.jpg", image: true }]);
  expect(usePanels.getState().sheet).toBeNull();
});

it("tells a picture from another file, and changes nothing when nobody chooses", async () => {
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [
      { uri: "file:///x", name: "plan.png", mimeType: "image/png", lastModified: 0 },
      { uri: "file:///y", name: "offer.pdf", mimeType: "application/pdf", lastModified: 0 },
    ],
  });
  await choose("Files");
  expect(useDraftFiles.getState().files.map(({ image }) => image)).toEqual([true, false]);

  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: true, assets: null });
  await choose("Files");
  expect(names()).toEqual(["plan.png", "offer.pdf"]);
});

it("says what to do when the camera is not allowed", async () => {
  jest
    .mocked(ImagePicker.requestCameraPermissionsAsync)
    .mockResolvedValue({ granted: false } as ImagePicker.CameraPermissionResponse);
  await choose("Camera");
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  expect(useDraftFiles.getState().notice).toBe("camera");
});

it("stops at the platform's limits and says so", () => {
  const { add, remove } = useDraftFiles.getState();
  add([file("big.zip", 20 * MB), file("too-much.zip", 6 * MB), file("small.txt", MB)]);
  expect(names()).toEqual(["big.zip", "small.txt"]);
  expect(useDraftFiles.getState().notice).toBe("limit");

  remove(useDraftFiles.getState().files[0].id);
  expect(useDraftFiles.getState().notice).toBeNull();
  add(["1", "2", "3", "4", "5"].map((name) => file(name)));
  expect(names()).toHaveLength(5);
});

it("sends files on their own, once, and drops them with the draft", async () => {
  const onSend = jest.fn();
  useDockStore.getState().show({
    shape: "field",
    composer: { placeholder: "Message", onSend, onTalk: jest.fn() },
    pet: { state: "idle", label: "Omni" },
  });
  const view = await render(<Dock />);
  await act(async () => useDraftFiles.getState().add([file("offer.pdf"), file("extra.pdf")]));
  await fireEvent.press(screen.getByLabelText("Remove extra.pdf"));
  await fireEvent.press(screen.getByLabelText("Send"));
  expect(onSend).toHaveBeenCalledWith("", [expect.objectContaining({ name: "offer.pdf" })]);
  expect(names()).toEqual([]);

  await act(async () => useDraftFiles.getState().add([file("left.pdf")]));
  await view.unmount();
  expect(names()).toEqual([]);
});

it("shows a sent file in its message", async () => {
  await render(
    <MessageRow
      conversationId="c"
      ends
      onEdit={jest.fn()}
      onLook={jest.fn()}
      message={{ id: "m", role: "user", text: "", files: [{ id: "f", ...file("offer.pdf") }] }}
    />,
  );
  expect(screen.getByText("offer.pdf")).toBeTruthy();
});

it("opens how freely the agent works on a page of its own, and comes back with the choice", async () => {
  const allow = jest.fn(async () => true);
  useWorkspace.setState({ front: null, mode: "ask_changes", allow });
  await act(async () => usePanels.getState().openSheet("attach"));
  await render(<AttachSheet />);

  await fireEvent.press(screen.getByText("Approvals"));
  expect(screen.queryByText("Photos")).toBeNull();
  await fireEvent.press(screen.getByText("Autopilot"));
  await act(async () => jest.advanceTimersByTimeAsync(600));
  expect(screen.getByText("Photos")).toBeTruthy();
  expect(allow).toHaveBeenCalledWith("autopilot", undefined);
});
