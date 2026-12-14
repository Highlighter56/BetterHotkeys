export function createRotationAngles(rotationCount, degreesPerStep) {
  if (!Number.isSafeInteger(rotationCount) || rotationCount < 1) {
    throw new RangeError("Icon rotation count must be a positive integer.");
  }
  if (
    !Number.isSafeInteger(degreesPerStep) ||
    degreesPerStep < 1 ||
    degreesPerStep > 360
  ) {
    throw new RangeError("Icon rotation step must be an integer from 1 to 360.");
  }

  const totalDegrees = rotationCount * 360;
  if (!Number.isSafeInteger(totalDegrees)) {
    throw new RangeError("Total icon rotation is too large.");
  }

  const angles = [];
  let rotatedDegrees = 0;
  while (rotatedDegrees < totalDegrees) {
    rotatedDegrees = Math.min(
      rotatedDegrees + degreesPerStep,
      totalDegrees
    );
    angles.push(rotatedDegrees % 360);
  }
  return angles;
}
