import { describe, expect, it } from "vitest";
import { getQuestionShape, nearestDistanceToShapeKm } from "./featureShapes.js";

describe("getQuestionShape", () => {
  it("vrne obliko za obstoječe vprašanje o reki", () => {
    const shape = getQuestionShape(8001);

    expect(shape).toBeDefined();
    expect(shape?.type).toBe("river");
    expect(shape?.coordinates.length).toBeGreaterThan(1);
  });

  it("vrne obliko za obstoječe vprašanje o gorovju", () => {
    const shape = getQuestionShape(4001);

    expect(shape).toBeDefined();
    expect(shape?.type).toBe("mountain");
    expect(shape?.coordinates.length).toBeGreaterThan(1);
  });

  it("vrne undefined za vprašanje brez shranjene oblike", () => {
    expect(getQuestionShape(8004)).toBeUndefined();
  });
});

describe("nearestDistanceToShapeKm", () => {
  const coordinates: [number, number][] = [
    [0, 0],
    [2, 0],
  ];

  it("vrne nič kilometrov za točko na liniji", () => {
    expect(
      nearestDistanceToShapeKm(
        { lng: 1, lat: 0 },
        coordinates,
      ),
    ).toBeCloseTo(0, 5);
  });

  it("izračuna razdaljo do linije in ne samo do njenih koordinat", () => {
    const distance = nearestDistanceToShapeKm(
      { lng: 1, lat: 1 },
      coordinates,
    );

    expect(distance).toBeCloseTo(111.195, 1);
  });

  it("izračuna razdaljo do oblike z eno samo točko", () => {
    expect(
      nearestDistanceToShapeKm(
        { lng: 0.1, lat: 0 },
        [[0, 0]],
      ),
    ).toBeCloseTo(11.12, 1);
  });

  it("vrže napako, če oblika nima koordinat", () => {
    expect(() =>
      nearestDistanceToShapeKm(
        { lng: 0, lat: 0 },
        [],
      ),
    ).toThrow("Geografska oblika mora vsebovati vsaj eno koordinato");
  });
});
