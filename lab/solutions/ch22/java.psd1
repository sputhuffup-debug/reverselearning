# SPOILERS: Chapter 22 lab answers, used by tests/Test-Kit.ps1.
#
# Each entry runs a Java source from this folder with the kit's JDK as a single-file program
# (java <Source> <Args>), with Input on stdin, and passes when the exit code is Exit and the output
# contains Expect (matched with -like, so avoid [ ] * and ? in it).
@{
    Java = @(
        @{ Name = '22A sample packet temperature';   Source = 'TelemetrySolution.java'; Args = @('A5', '07', '04', 'E8', 'E4', '02', '03', 'AB'); Input = @(); Exit = 0; Expect = 'Temperature: -24 C' }
        @{ Name = '22A sample packet altitude';      Source = 'TelemetrySolution.java'; Args = @('A5', '07', '04', 'E8', 'E4', '02', '03', 'AB'); Input = @(); Exit = 0; Expect = 'Altitude: 515 km' }
        @{ Name = '22A second packet, panels stowed'; Source = 'TelemetrySolution.java'; Args = @('A5', '0C', '04', '15', '37', '01', 'F4', '7A'); Input = @(); Exit = 0; Expect = 'Solar panels: stowed' }
        @{ Name = '22A corrupted checksum';          Source = 'TelemetrySolution.java'; Args = @('A5', '07', '04', 'E8', 'E4', '02', '03', 'AC'); Input = @(); Exit = 1; Expect = 'Checksum mismatch: computed ab, packet says ac' }
        @{ Name = '22A bad sync byte';               Source = 'TelemetrySolution.java'; Args = @('A4', '07', '04', 'E8', 'E4', '02', '03', 'AB'); Input = @(); Exit = 1; Expect = 'Bad packet' }
        @{ Name = '22B puzzle box combination';      Source = 'PuzzleBoxSolution.java'; Args = @(); Input = @(); Exit = 0; Expect = 'Combination: 4-7-1-9-2-6' }
        @{ Name = '22B decoys counted';              Source = 'PuzzleBoxSolution.java'; Args = @(); Input = @(); Exit = 0; Expect = 'Decoys: 5' }
        @{ Name = '22B lid opens';                   Source = 'PuzzleBoxSolution.java'; Args = @(); Input = @(); Exit = 0; Expect = 'The lid clicks open.' }
    )
}
