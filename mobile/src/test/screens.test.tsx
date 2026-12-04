import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { loadData } from "../data/load";
import { files } from "./fixtures";
import AlertScreen from "../app/alert";
import RootLayout from "../app/_layout";
import TabsLayout from "../app/(tabs)/_layout";
import AlertsScreen from "../app/(tabs)/alerts";
import FleetScreen from "../app/(tabs)/index";

jest.mock("../data/load", () => ({
  ...jest.requireActual("../data/load"),
  loadData: jest.fn(),
}));

const mockedLoad = jest.mocked(loadData);

function serve({ offline = false } = {}) {
  mockedLoad.mockImplementation(async (path: string) => {
    if (!(path in files)) throw new Error(`Unexpected file ${path}`);
    return { data: files[path] as never, savedAt: Date.now() - 2 * 60 * 60 * 1000, offline };
  });
}

const routes = {
  _layout: RootLayout,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/index": FleetScreen,
  "(tabs)/alerts": AlertsScreen,
  alert: AlertScreen,
};

beforeEach(() => {
  mockedLoad.mockReset();
});

describe("Fleet", () => {
  it("shows the month's figures, the vessel that needs a check and every vessel", async () => {
    serve();
    await renderRouter(routes, { initialUrl: "/" });

    expect(await screen.findByText("Trips")).toBeTruthy();
    expect(screen.getByText("2 critical · 0 warning")).toBeTruthy();
    expect(
      screen.getByText("Sólveig burns 8 % more fuel than at the start of the month."),
    ).toBeTruthy();
    expect(screen.getByLabelText(/^Lundi, Rigid inflatable boat, OK, 3 hard hits/)).toBeTruthy();
    expect(screen.getByLabelText(/^Sólveig, Fishing vessel, check hull, 0 hard hits/)).toBeTruthy();
    expect(screen.queryByText(/Offline/)).toBeNull();
  });

  it("says how old the data is when it comes from the phone", async () => {
    serve({ offline: true });
    await renderRouter(routes, { initialUrl: "/" });

    expect(await screen.findByText("Offline · showing data from 2 h ago")).toBeTruthy();
  });

  it("explains the problem and offers to try again when nothing can be loaded", async () => {
    mockedLoad.mockRejectedValue(
      new Error("No connection, and this has not been downloaded before."),
    );
    await renderRouter(routes, { initialUrl: "/" });

    expect(
      await screen.findByText(
        "No connection, and this has not been downloaded before.",
        {},
        { timeout: 4000 },
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("Alerts", () => {
  it("lists every alert and filters by severity", async () => {
    serve();
    await renderRouter(routes, { initialUrl: "/alerts" });

    expect(await screen.findByText("2 of 2 alerts · newest first")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Critical" }));
    });
    expect(await screen.findByText("1 of 2 alerts · newest first")).toBeTruthy();
    expect(
      screen.getByText("Speed reached 32.8 kn, over the 30 kn limit for 4.5 min."),
    ).toBeTruthy();
    expect(screen.queryByText("Impact of 3.6 g, over the 3 g limit.")).toBeNull();
  });

  it("opens filtered by vessel from a link", async () => {
    serve();
    await renderRouter(routes, { initialUrl: "/alerts?vessel=solveig" });

    expect(await screen.findByText("1 of 2 alerts · newest first")).toBeTruthy();
    expect(screen.getByText("Impact of 3.6 g, over the 3 g limit.")).toBeTruthy();
  });
});

describe("Alert detail", () => {
  it("shows the message, the track, the chart with its limit and the figures", async () => {
    serve();
    await renderRouter(routes, { initialUrl: "/alert?id=20261130-lundi-2-1" });

    expect(
      await screen.findByRole("header", {
        name: "Speed reached 32.8 kn, over the 30 kn limit for 4.5 min.",
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText(/Track of the trip from Reykjavík to Reykjavík/)).toBeTruthy();
    expect(screen.getByText("- - Limit 30 kn")).toBeTruthy();
    expect(screen.getByText("32.8 kn")).toBeTruthy();
    expect(screen.getByText("1.5 min")).toBeTruthy();
  });

  it("says so when the alert does not exist", async () => {
    serve();
    await renderRouter(routes, { initialUrl: "/alert?id=nope" });

    expect(await screen.findByText("This alert does not exist.")).toBeTruthy();
  });
});
