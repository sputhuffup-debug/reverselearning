/* Chapter 26, Lab 26A: the greenhouse controller. It loads its plan library while it runs. Find
 * today's nutrient code with PE-bear and Ghidra, not here. */
#include <windows.h>
#include <stdio.h>

typedef int (*plan_fn)(int day);

int main(void) {
    const int day = 42;
    HMODULE lib = LoadLibraryA("greenhouse.dll");
    if (!lib) { puts("Plan library missing."); return 2; }
    plan_fn mix = (plan_fn)GetProcAddress(lib, MAKEINTRESOURCEA(3));
    plan_fn water = (plan_fn)GetProcAddress(lib, "plan_water");
    if (!mix || !water) { puts("Plan library damaged."); return 2; }

    int code = 0;
    printf("Season day %d. Watering plan: %d litres.\nNutrient code: ", day, water(day));
    if (scanf("%d", &code) != 1) return 2;
    if (code != mix(day)) {
        puts("Wrong nutrient code. The dosing pump stays off.");
        return 1;
    }
    puts("Nutrient mix accepted: dosing pump on.");
    return 0;
}
