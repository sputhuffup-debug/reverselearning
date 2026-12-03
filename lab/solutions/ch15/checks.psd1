# SPOILERS: Chapter 15 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
# ringtoss is Lab 15A and potion is Lab 15B.
@{
    Checks = @(
        @{ Name = 'ex1 right sequence 4 1 6 3 7'; Program = 'ex1'; Input = @('4', '1', '6', '3', '7');      Exit = 0; Expect = 'The vault opens.' }
        @{ Name = 'ex1 wrong order';              Program = 'ex1'; Input = @('1', '4', '6', '3', '7', '0'); Exit = 1; Expect = 'The vault stays shut.' }
        @{ Name = 'ex1 handle too early';         Program = 'ex1'; Input = @('4', '1', '7', '0');           Exit = 1; Expect = "The handle won't move." }
        @{ Name = 'ex2 right code';               Program = 'ex2'; Input = @('11389730');                   Exit = 0; Expect = 'Door unlocked.' }
        @{ Name = 'ex2 code not reversed';        Program = 'ex2'; Input = @('03798311');                   Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'ex2 short code';               Program = 'ex2'; Input = @('1138');                       Exit = 1; Expect = 'The code has 8 digits.' }
        @{ Name = 'ex2 solver code';              Program = 'ex2'; Input = @('{keygen}');                   Exit = 0; Expect = 'Door unlocked.'
           Keygen = 'solve.py'; KeygenArgs = @('ex2') }
        @{ Name = 'ringtoss 13 14 13 14 12';  Program = 'ringtoss'; Input = @('13', '14', '13', '14', '12'); Exit = 0; Expect = 'The giant teddy is yours.' }
        @{ Name = 'ringtoss 12 first';        Program = 'ringtoss'; Input = @('12', '13', '14', '13', '14'); Exit = 0; Expect = 'The giant teddy is yours.' }
        @{ Name = 'ringtoss five 14s';        Program = 'ringtoss'; Input = @('14', '14', '14', '14', '14'); Exit = 1; Expect = 'Better luck next time.' }
        @{ Name = 'ringtoss bonus wasted on 16'; Program = 'ringtoss'; Input = @('13', '16', '14', '13', '14'); Exit = 1; Expect = 'Better luck next time.' }
        @{ Name = 'potion m e n f s 5 b';     Program = 'potion';   Input = @('m', 'e', 'n', 'f', 's', '5', 'b'); Exit = 0; Expect = 'A perfect Silver Draught!' }
        @{ Name = 'potion stirred 4 turns';   Program = 'potion';   Input = @('m', 'e', 'n', 'f', 's', '4', 'b'); Exit = 1; Expect = 'The potion fizzles' }
        @{ Name = 'potion wrong order';       Program = 'potion';   Input = @('m', 'e', 'f', 'n', 's', '5', 'b'); Exit = 1; Expect = 'The potion fizzles' }
        @{ Name = 'potion stirred in two goes'; Program = 'potion'; Input = @('m', 's', '2', 'e', 'n', 's', '3', 'f', 'b'); Exit = 0; Expect = 'A perfect Silver Draught!' }
    )
}
