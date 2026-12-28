package io.github.conectionist.romanianwhist

import com.dropbox.differ.SimpleImageComparator
import com.github.takahirom.roborazzi.AndroidComposePreviewTester
import com.github.takahirom.roborazzi.ComposePreviewTester
import com.github.takahirom.roborazzi.ComposePreviewTester.TestParameter.JUnit4TestParameter.AndroidPreviewJUnit4TestParameter
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.RoborazziOptions
import com.github.takahirom.roborazzi.ThresholdValidator
import com.github.takahirom.roborazzi.captureRoboImage

/** Fails on any difference: Roborazzi's own comparator passes pixels that are only slightly off. */
@OptIn(ExperimentalRoborazziApi::class)
class ExactPreviewTester :
    ComposePreviewTester<AndroidPreviewJUnit4TestParameter> by AndroidComposePreviewTester(
        capturer = { parameter ->
            parameter.preview.captureRoboImage(
                filePath = parameter.filePath,
                roborazziOptions = parameter.roborazziOptions.exact(),
                roborazziComposeOptions = parameter.roborazziComposeOptions,
            )
        },
    )

@OptIn(ExperimentalRoborazziApi::class)
private fun RoborazziOptions.exact(): RoborazziOptions {
    val exact = compareOptions.copy(
        imageComparator = SimpleImageComparator(maxDistance = 0f),
        resultValidator = ThresholdValidator(0f),
    )
    return copy(compareOptions = exact)
}
