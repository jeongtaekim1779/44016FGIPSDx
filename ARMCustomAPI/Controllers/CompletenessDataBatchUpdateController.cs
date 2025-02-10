using ARMCustomAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class CompletenessDataBatchUpdateController : ControllerBase
    {
        private readonly ILogger<CompletenessDataBatchUpdateController> _logger;
        private readonly CompletenessDataService _completenessDataService;

        public CompletenessDataBatchUpdateController(ILogger<CompletenessDataBatchUpdateController> logger, CompletenessDataService completenessDataService)
        {
            _logger = logger;
            _completenessDataService = completenessDataService;
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> UpdateCompletenessData()
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _completenessDataService.RefreshCompletenessDataAsync();

                return Ok(new { message = "Completeness data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }

        [AllowAnonymous]
        [HttpPost("public")]
        public async Task<IActionResult> UpdateCompletenessDataByScheduler()
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _completenessDataService.RefreshCompletenessDataAsync();

                return Ok(new { message = "Completeness data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }
    }
}
