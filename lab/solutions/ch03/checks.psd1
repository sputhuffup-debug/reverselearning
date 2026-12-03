# SPOILERS: Chapter 3 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'lighthouse decoded code';  Program = 'lighthouse'; Input = @('gale-at-midnight'); Exit = 0; Expect = 'The lamp answers: signal accepted.' }
        @{ Name = 'lighthouse stored bytes';  Program = 'lighthouse'; Input = @('PV[R');             Exit = 1; Expect = 'The lamp stays dark.' }
        @{ Name = 'weather lowest reading';   Program = 'weather';    Input = @('-43');              Exit = 0; Expect = 'Log confirmed. Frost warning issued.' }
        @{ Name = 'weather read as unsigned'; Program = 'weather';    Input = @('65493');            Exit = 1; Expect = 'That does not match the log.' }
        @{ Name = 'weather offline marker';   Program = 'weather';    Input = @('-32768');           Exit = 1; Expect = 'That does not match the log.' }
        @{ Name = 'weather not a number';     Program = 'weather';    Input = @('cold');             Exit = 2; Expect = 'Readings are whole numbers' }
    )
}
