# SPOILERS: Chapter 5 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'oven 30 cm, 4 toppings';    Program = 'oven';   Input = @('30', '4', '390'); Exit = 0; Expect = 'Oven started: 390 seconds.' }
        @{ Name = 'oven 40 cm, 8 toppings cap'; Program = 'oven';  Input = @('40', '8', '600'); Exit = 0; Expect = 'Oven started: 600 seconds.' }
        @{ Name = 'oven wrong time';           Program = 'oven';   Input = @('30', '4', '400'); Exit = 1; Expect = 'Wrong bake time.' }
        @{ Name = 'oven uncapped time';        Program = 'oven';   Input = @('40', '8', '830'); Exit = 1; Expect = 'Wrong bake time.' }
        @{ Name = 'vacuum route HFCG';         Program = 'vacuum'; Input = @('HFCG');           Exit = 0; Expect = 'Route accepted. Cleaning started.' }
        @{ Name = 'vacuum same zones, wrong order'; Program = 'vacuum'; Input = @('GCFH');      Exit = 1; Expect = 'Route rejected.' }
        @{ Name = 'vacuum lower case';         Program = 'vacuum'; Input = @('hfcg');           Exit = 1; Expect = 'Route rejected.' }
    )
}
