/* Chapter 26, Lab 26A: greenhouse.dll, the greenhouse controller's plan library. Its exports and
 * their ordinals are set in labA_greenhouse.def. Find what each does with Ghidra, not here. */
#include <windows.h>

int plan_water(int day) { return (day * 13 + 40) % 1000; }
int plan_light(int day) { return (day * day + 17) % 1000; }
int plan_mix(int day)   { return (day * 7 + day / 3 * 11 + 205) % 1000; }
