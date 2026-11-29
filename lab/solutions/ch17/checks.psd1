# SPOILERS: Chapter 17 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex4 right passphrase';         Program = 'ex4'; Input = @('meadow-falcon-tundra-amber'); Exit = 0; Expect = 'Passphrase accepted.' }
        @{ Name = 'ex4 upper case accepted';      Program = 'ex4'; Input = @('MEADOW-Falcon-TUNDRA-amber'); Exit = 0; Expect = 'Passphrase accepted.' }
        @{ Name = 'ex4 table order';              Program = 'ex4'; Input = @('amber-falcon-meadow-tundra'); Exit = 1; Expect = 'Locked out.' }
        @{ Name = 'ex4 extra word';               Program = 'ex4'; Input = @('meadow-falcon-tundra-amber-orbit', 'meadow', 'x'); Exit = 1; Expect = 'Wrong passphrase.' }
    )
}
