use crate::error::InkError;

/// Represents stylus tilt along the X and Y axes.
///
/// Both axes use degrees and must remain within -90.0 to 90.0.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct InkTilt {
    x: f32,
    y: f32,
}

impl InkTilt {
    pub fn new(x: f32, y: f32) -> Result<Self, InkError> {
        if !x.is_finite()
            || !y.is_finite()
            || !(-90.0..=90.0).contains(&x)
            || !(-90.0..=90.0).contains(&y)
        {
            return Err(InkError::InvalidTilt);
        }

        Ok(Self { x, y })
    }

    pub const fn x(&self) -> f32 {
        self.x
    }

    pub const fn y(&self) -> f32 {
        self.y
    }
}

/// Represents a single validated input point in document space.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct InkPoint {
    x: f64,
    y: f64,
    pressure: f32,
    timestamp_us: u64,
    tilt: Option<InkTilt>,
}

impl InkPoint {
    pub fn new(
        x: f64,
        y: f64,
        pressure: f32,
        timestamp_us: u64,
        tilt: Option<InkTilt>,
    ) -> Result<Self, InkError> {
        if !x.is_finite() || !y.is_finite() {
            return Err(InkError::NonFiniteCoordinate);
        }

        if !pressure.is_finite() || !(0.0..=1.0).contains(&pressure) {
            return Err(InkError::InvalidPressure);
        }

        Ok(Self {
            x,
            y,
            pressure,
            timestamp_us,
            tilt,
        })
    }

    pub const fn x(&self) -> f64 {
        self.x
    }

    pub const fn y(&self) -> f64 {
        self.y
    }

    pub const fn pressure(&self) -> f32 {
        self.pressure
    }

    pub const fn timestamp_us(&self) -> u64 {
        self.timestamp_us
    }

    pub const fn tilt(&self) -> Option<InkTilt> {
        self.tilt
    }
}
