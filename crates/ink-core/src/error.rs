use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum InkError {
    NonFiniteCoordinate,
    InvalidPressure,
    InvalidTilt,
    InvalidTimestamp,
    InvalidBrushSize,
    InvalidOpacity,
    InvalidDocumentDimensions,
    InvalidDocumentId,
    PointOutsideDocumentBounds,
    EmptyStroke,
    DuplicateStrokeId,
    StrokeIdExhausted,
}

impl fmt::Display for InkError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::NonFiniteCoordinate => "Coordinate must be finite",
            Self::InvalidPressure => "Pressure must be between 0.0 and 1.0",
            Self::InvalidTilt => "Tilt must be finite and within -90 to 90 degrees",
            Self::InvalidTimestamp => "Stroke timestamp must be non-decreasing",
            Self::InvalidBrushSize => "Brush size must be positive and finite",
            Self::InvalidOpacity => "Opacity must be within 0.0 and 1.0",
            Self::InvalidDocumentDimensions => "Document dimensions must be positive and finite",
            Self::InvalidDocumentId => {
                "Document ID must be non-empty and have no surrounding whitespace"
            }
            Self::PointOutsideDocumentBounds => "Point lies outside document boundaries",
            Self::EmptyStroke => "A stroke must contain at least one point",
            Self::DuplicateStrokeId => "Stroke ID already exists",
            Self::StrokeIdExhausted => "Stroke ID counter exhausted",
        };

        f.write_str(message)
    }
}

impl std::error::Error for InkError {}
